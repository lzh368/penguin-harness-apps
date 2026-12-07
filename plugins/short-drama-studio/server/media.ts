import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { routedClientType } from "@prismshadow/mmsp/credentials";
import type { ContentItem, UniConfig } from "@prismshadow/mmsp";
import type {
  ModelRef,
  StudioModelRequests,
  StudioModelTable,
  StudioProjectAccess,
} from "./host.js";

type Operation = "t2i" | "t2v";
type Model = ModelRef & { effective: { clientType?: string } };
type CatalogRow = {
  model: string;
  client: string;
  input: string[];
  output: string[];
};
declare const MEDIA_CATALOG: CatalogRow[];
const referenceClients = new Set(["google-official", "google-genai"]);
const maxImageBytes = 20 * 1024 * 1024;
const maxResultBytes = 128 * 1024 * 1024;
const imageTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const videoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const ratios = [
  "1:1",
  "2:3",
  "3:2",
  "3:4",
  "4:3",
  "9:16",
  "16:9",
  "21:9",
] as const;

function capabilities(models: Model[]) {
  const imageModels: ModelRef[] = [],
    videoModels: ModelRef[] = [];
  const referenceImageModels: ModelRef[] = [],
    referenceVideoModels: ModelRef[] = [];
  for (const model of models) {
    const client = routedClientType(model.modelId, model.effective.clientType);
    // The Go adapter forwards MMSP content items byte-for-byte. An upstream
    // catalog entry must also support this modality. Never guess from an id prefix.
    const relay = model.provider === "penguin-go" && client === "mmsp";
    const rows = MEDIA_CATALOG.filter(
      (row) => row.model === model.modelId && (relay || row.client === client),
    );
    const ref = { provider: model.provider, modelId: model.modelId };
    const add = (
      output: string,
      available: ModelRef[],
      references: ModelRef[],
    ) => {
      const matching = rows.filter(
        (row) => row.input.includes("Text") && row.output.includes(output),
      );
      if (matching.length === 0) return;
      available.push(ref);
      if (
        matching.every(
          (row) =>
            row.input.includes("Image") && referenceClients.has(row.client),
        )
      )
        references.push(ref);
    };
    add("Image", imageModels, referenceImageModels);
    add("Video", videoModels, referenceVideoModels);
  }
  return {
    version: 1,
    operations: ["t2i", "t2v"],
    imageModels,
    videoModels,
    referenceImageModels,
    referenceVideoModels,
  };
}

class InputError extends Error {}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new InputError("Expected a JSON object.");
  return value as Record<string, unknown>;
}
function choice<T extends string>(
  value: unknown,
  choices: readonly T[],
  label: string,
): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !choices.includes(value as T))
    throw new InputError("Unsupported " + label + ".");
  return value as T;
}
function reference(value: unknown): ContentItem {
  const { data, mimeType } = record(value);
  if (typeof mimeType !== "string" || !imageTypes.has(mimeType))
    throw new InputError("Use a PNG, JPEG, WebP or GIF reference.");
  if (
    typeof data !== "string" ||
    data.length === 0 ||
    data.length > Math.ceil(maxImageBytes / 3) * 4 ||
    data.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    throw new InputError(
      "Invalid base64 reference image or reference exceeds 20 MiB.",
    );
  const bytes = Buffer.from(data, "base64");
  if (bytes.byteLength > maxImageBytes)
    throw new InputError("Reference image exceeds 20 MiB.");
  return { type: "inline_data.done", data: bytes, mime_type: mimeType };
}
function settings(op: Operation, body: Record<string, unknown>): UniConfig {
  const aspect_ratio = choice(body.aspectRatio, ratios, "aspect ratio");
  if (op === "t2i") {
    const resolution = choice(
      body.resolution,
      ["1K", "2K"] as const,
      "image resolution",
    );
    return aspect_ratio || resolution
      ? { image_config: { aspect_ratio, resolution } }
      : {};
  }
  const resolution = choice(
    body.resolution,
    ["360p", "720p", "1080p", "4K"] as const,
    "video resolution",
  );
  const duration = body.duration;
  if (
    duration !== undefined &&
    (typeof duration !== "number" ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 120)
  )
    throw new InputError("Video duration must be 1–120 seconds.");
  return aspect_ratio || resolution || duration
    ? { video_config: { aspect_ratio, resolution, duration } }
    : {};
}

export function makeMediaRoutes(
  requests: StudioModelRequests,
  models: StudioModelTable,
  access: StudioProjectAccess,
) {
  const app = new Hono<{ Variables: { user: { userId: string } } }>();
  app.use("*", (c, next) => {
    access.requireProjectAccess(c.var.user.userId, c.req.param("projectId")!);
    return next();
  });
  app.get("/capabilities", async (c) =>
    c.json(
      capabilities((await models.getModels(c.req.param("projectId")!)).models),
    ),
  );
  app.post(
    "/:operation",
    bodyLimit({
      maxSize: Math.ceil(maxImageBytes / 3) * 4 + 400_000,
      onError: (c) =>
        c.json(
          {
            error: {
              code: "reference_too_large",
              message: "Reference image exceeds 20 MiB.",
            },
          },
          413,
        ),
    }),
    async (c) => {
      const op = c.req.param("operation");
      if (op !== "t2i" && op !== "t2v")
        return c.json(
          {
            error: {
              code: "unknown_operation",
              message: "Unknown media operation.",
            },
          },
          404,
        );
      const projectId = c.req.param("projectId")!;
      let body: Record<string, unknown>;
      try {
        body = record(await c.req.json());
      } catch {
        throw new InputError("Expected a JSON object.");
      }
      const requested = record(body.model);
      const caps = capabilities((await models.getModels(projectId)).models);
      const offered = op === "t2i" ? caps.imageModels : caps.videoModels;
      const acceptsImage =
        op === "t2i" ? caps.referenceImageModels : caps.referenceVideoModels;
      const matches = (m: ModelRef) =>
        m.provider === requested.provider && m.modelId === requested.modelId;
      const model = offered.find(matches);
      if (!model)
        throw new InputError(
          "Select a configured model that supports this media operation.",
        );
      const items: ContentItem[] = [];
      if (body.image !== undefined) {
        if (!acceptsImage.some(matches))
          throw new InputError(
            "This model cannot use a reference image for this operation.",
          );
        items.push(reference(body.image));
      }
      if (
        typeof body.text !== "string" ||
        !body.text.trim() ||
        body.text.length > 100_000
      )
        throw new InputError("Provide a prompt of up to 100,000 characters.");
      items.push({ type: "text.done", text: body.text });
      if (
        body.sessionId !== undefined &&
        (typeof body.sessionId !== "string" ||
          !body.sessionId ||
          body.sessionId.length > 200)
      )
        throw new InputError("Invalid session id.");
      const scope = {
        projectId,
        sessionId: body.sessionId as string | undefined,
        purpose: "@penguinharness/short-drama-studio:" + op,
      };
      const events = requests.stream(scope, model, {
        messages: [{ role: "user", content_items: items }],
        config: settings(op, body),
        signal: c.req.raw.signal,
      });
      let result: { data: Buffer; mime: string } | undefined;
      for await (const event of events) {
        for (const item of event.content_items) {
          if (item.type !== "inline_data.done") continue;
          const mime = item.mime_type.toLowerCase();
          if (
            !(op === "t2i"
              ? imageTypes.has(mime) || mime === "image/avif"
              : videoTypes.has(mime)) ||
            !item.data.byteLength ||
            result
          )
            continue;
          if (item.data.byteLength > maxResultBytes)
            return c.json(
              {
                error: {
                  code: "result_too_large",
                  message: "Generated media exceeds 128 MiB.",
                },
              },
              502,
            );
          result = { data: item.data, mime };
        }
      }
      if (!result)
        return c.json(
          {
            error: {
              code: "missing_media",
              message: "The model returned no playable media.",
            },
          },
          502,
        );
      return new Response(new Uint8Array(result.data), {
        headers: {
          "Content-Type": result.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    },
  );
  app.onError((error, c) => {
    if (error instanceof InputError)
      return c.json(
        { error: { code: "invalid_request", message: error.message } },
        400,
      );
    const status = (error as { status?: unknown }).status;
    if (status === 403 || status === 404)
      return c.json(
        {
          error: {
            code: "access_or_resource",
            message: "Project, session or model is unavailable.",
          },
        },
        status,
      );
    return c.json(
      {
        error: {
          code: "media_request_failed",
          message:
            "The project model request failed. Check the provider connection, available credit and supported generation settings.",
        },
      },
      502,
    );
  });
  return app;
}
