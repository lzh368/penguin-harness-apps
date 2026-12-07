import { Bind, Component, Use } from "@prismshadow/penguin-core/plugin";
import { ShortDramaStudioPlugin } from "./card.js";
import {
  StudioModelRequests,
  StudioModelTable,
  StudioProjectAccess,
} from "./host.js";
import { makeMediaRoutes } from "./media.js";

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "short-drama-studio.media",
        prefix: "/api/projects/:projectId/short-drama-media",
        auth: "user",
        order: 300,
      },
    ],
  },
})
export class ShortDramaMedia {
  @Use() private readonly requests!: StudioModelRequests;
  @Use() private readonly models!: StudioModelTable;
  @Use() private readonly access!: StudioProjectAccess;
  @Bind("short-drama-studio.media") private routes!: ReturnType<
    typeof makeMediaRoutes
  >;
  setup(): void {
    this.routes = makeMediaRoutes(this.requests, this.models, this.access);
  }
}
export default { modules: [ShortDramaStudioPlugin, ShortDramaMedia] };
