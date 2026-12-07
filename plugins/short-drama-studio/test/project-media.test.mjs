import { expect, it, vi } from "vitest";
import plugin from "../dist/index.js";

const video = { provider: "penguin-go", modelId: "gemini-omni-1.2-flash" };
const image = { provider: "penguin-go", modelId: "gemini-3.1-flash-image" };
const textOnlyImage = { provider: "openai", modelId: "gpt-image-2.6-sunburst" };
const prompt = "A blue lantern beside a rainy window";
const reference = { data: "dGVzdA==", mimeType: "image/png" };

function mount({ deny = false, events } = {}) {
  // Exercise the packaged class and its actual HTTP handlers. Replace only the
  // three services injected by the host, so the suite also runs without its SDK.
  const Module = plugin.modules.find(
    (entry) => entry.name === "ShortDramaMedia",
  );
  const component = new Module();
  const stream = vi.fn(async function* () {
    if (events instanceof Error) throw events;
    yield* events ?? [
      {
        content_items: [
          {
            type: "inline_data.done",
            data: Buffer.from([1, 2, 3]),
            mime_type: "video/mp4",
          },
        ],
      },
    ];
  });
  component.requests = { stream };
  const getModels = vi.fn(async () => ({
    models: [
      { ...video, effective: { clientType: "mmsp" } },
      { ...image, effective: { clientType: "mmsp" } },
      { ...textOnlyImage, effective: { clientType: "openai-official" } },
      {
        provider: "custom",
        modelId: video.modelId,
        effective: { clientType: "openai-chat" },
      },
    ],
  }));
  component.models = { getModels };
  const requireProjectAccess = vi.fn(() => {
    if (deny) throw Object.assign(new Error("denied"), { status: 403 });
  });
  component.access = { requireProjectAccess };
  component.setup();
  const app = new component.routes.constructor();
  app.use("*", (ctx, next) => {
    ctx.set("user", { userId: "member" });
    return next();
  });
  const prefix = "/api/projects/:projectId/short-drama-media";
  app.route(prefix, component.routes);
  const path = (suffix) =>
    prefix.replace(":projectId", "project-a") + "/" + suffix;
  const get = () => app.request(path("capabilities"));
  const post = (op, body) =>
    app.request(path(op), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  return { get, post, stream, requireProjectAccess, getModels };
}

it("offers only configured media routes and separates reference-capable models", async () => {
  const { get, requireProjectAccess } = mount();
  const res = await get();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({
    version: 1,
    operations: ["t2i", "t2v"],
    imageModels: [image, textOnlyImage],
    videoModels: [video],
    referenceImageModels: [image],
    referenceVideoModels: [video],
  });
  expect(requireProjectAccess).toHaveBeenCalledWith("member", "project-a");
});

it("passes the chosen model, session, bytes and video settings into the project's request", async () => {
  const { post, stream } = mount();
  const res = await post("t2v", {
    model: video,
    sessionId: "scene-1",
    text: prompt,
    aspectRatio: "9:16",
    resolution: "720p",
    duration: 5,
    image: reference,
  });
  expect(res.status).toBe(200);
  expect(res.headers.get("Content-Type")).toBe("video/mp4");
  expect(Array.from(new Uint8Array(await res.arrayBuffer()))).toEqual([
    1, 2, 3,
  ]);
  const [scope, model, request] = stream.mock.calls[0];
  expect(scope).toEqual({
    projectId: "project-a",
    sessionId: "scene-1",
    purpose: "@penguinharness/short-drama-studio:t2v",
  });
  expect(model).toEqual(video);
  expect(request.messages).toEqual([
    {
      role: "user",
      content_items: [
        {
          type: "inline_data.done",
          data: Buffer.from("test"),
          mime_type: "image/png",
        },
        { type: "text.done", text: prompt },
      ],
    },
  ]);
  expect(request.config.video_config).toEqual({
    aspect_ratio: "9:16",
    resolution: "720p",
    duration: 5,
  });
  expect(request.signal).toBeInstanceOf(AbortSignal);
});

it("rejects unauthorized reads and calls before consulting the Project's models", async () => {
  const { get, post, getModels, stream } = mount({ deny: true });
  expect((await get()).status).toBe(403);
  expect((await post("t2v", { model: video, text: prompt })).status).toBe(403);
  expect(getModels).not.toHaveBeenCalled();
  expect(stream).not.toHaveBeenCalled();
});

it.each([
  ["t2i", { model: textOnlyImage, text: prompt, image: reference }],
  ["t2v", { model: image, text: prompt }],
  [
    "t2v",
    {
      model: video,
      text: prompt,
      image: { mimeType: "image/png", data: "bad!" },
    },
  ],
  ["t2v", { model: video, text: prompt, duration: -1 }],
])(
  "rejects unsupported models, references and parameters before dispatch",
  async (op, body) => {
    const { post, stream } = mount();
    expect((await post(op, body)).status).toBe(400);
    expect(stream).not.toHaveBeenCalled();
  },
);

it("keeps upstream failures and missing video from producing successful output", async () => {
  const body = { model: video, text: prompt };
  const empty = await mount({
    events: [{ content_items: [{ type: "text.done", text: "Caption only" }] }],
  }).post("t2v", body);
  expect(empty.status).toBe(502);
  expect((await empty.json()).error.code).toBe("missing_media");
  const failed = await mount({
    events: new Error("provider details containing a secret"),
  }).post("t2v", body);
  expect(failed.status).toBe(502);
  expect((await failed.json()).error.code).toBe("media_request_failed");
});
