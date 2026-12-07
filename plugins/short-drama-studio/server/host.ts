import { Interface } from "@prismshadow/penguin-core/plugin";
import type { Opaque } from "@prismshadow/penguin-core/plugin";
import type { ProjectModelRequest } from "@prismshadow/penguin-core";
import type { UniEvent } from "@prismshadow/mmsp";

export interface ModelRef {
  provider: string;
  modelId: string;
}
export interface ModelRequestScope {
  projectId: string;
  sessionId?: string;
  purpose: string;
}
interface ProjectModelTable {
  models: {
    provider: string;
    modelId: string;
    effective: { clientType?: string };
  }[];
}

@Interface()
export abstract class StudioModelRequests {
  abstract stream(
    scope: ModelRequestScope,
    model: ModelRef,
    request: Opaque<"ProjectModelRequest", ProjectModelRequest>,
  ): AsyncIterable<Opaque<"UniEvent", UniEvent>>;
}

@Interface()
export abstract class StudioModelTable {
  abstract getModels(projectId: string): Promise<ProjectModelTable>;
}

@Interface()
export abstract class StudioProjectAccess {
  abstract requireProjectAccess(userId: string, projectId: string): void;
}
