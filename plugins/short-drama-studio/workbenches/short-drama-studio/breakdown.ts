import {
  CARDBOARD_HOUSE_SCRIPT,
  type CharacterCard,
  type DramaProjectState,
  type LocationCard,
  type ShotItem,
  compileShotPromptWithAnchors,
  createCardboardHouseCharacters,
  createCardboardHouseLocations,
  createCardboardHouseShots,
} from "./preset.js";

export interface BreakdownResult {
  title: string;
  subtitle: string;
  genre: string;
  characters: CharacterCard[];
  locations: LocationCard[];
  shots: ShotItem[];
  usedAgentSession: boolean;
}

interface ParsedSceneBlock {
  sceneId: string;
  title: string;
  cameraHint: string;
  cameraAngle?: string;
  cameraMovement?: string;
  characterNames?: string[];
  videoPrompt?: string;
  durationSec: number;
  locationHint: string;
  narrative: string;
  audioCue: string;
  subtitleText: string;
}

export function parseSceneBlocksFromScript(
  scriptText: string,
): ParsedSceneBlock[] {
  const lines = scriptText.replace(/\r\n/g, "\n").split("\n");
  const blocks: ParsedSceneBlock[] = [];
  let current: ParsedSceneBlock | null = null;
  const narrativeBuffer: string[] = [];

  const flushCurrent = () => {
    if (!current) return;
    const joined = narrativeBuffer.join(" ").trim();
    if (joined) {
      current.narrative = joined;
    }
    if (!current.subtitleText && current.narrative) {
      const subInline = current.narrative.match(
        /[（(](?:字幕|台词|旁白)[:：]\s*([^）)]+)[）)]/,
      );
      if (subInline) {
        current.subtitleText = subInline[1]
          .trim()
          .replace(/^[“「]|[”」]$/g, "");
        current.narrative = current.narrative.replace(subInline[0], "").trim();
      } else {
        current.subtitleText = current.narrative.slice(0, 42);
      }
    }
    blocks.push(current);
    current = null;
    narrativeBuffer.length = 0;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === "---") continue;

    // 1. Match numbered shot lines: e.g. `1. 【远景·雨夜天台】闪电划破城市霓虹...（字幕：...）`
    const numberedMatch = line.match(
      /^(\d+)[\.、．]\s*(?:【([^】]+)】)?\s*(.+)$/,
    );
    if (numberedMatch) {
      flushCurrent();
      const idx = blocks.length + 1;
      const bracketMeta = (numberedMatch[2] || "").trim();
      let bodyText = (numberedMatch[3] || "").trim();

      let subtitleText = "";
      const inlineSub = bodyText.match(
        /[（(](?:字幕|台词|旁白)[:：]\s*([^）)]+)[）)]/,
      );
      if (inlineSub) {
        subtitleText = inlineSub[1].trim().replace(/^[“「]|[”」]$/g, "");
        bodyText = bodyText.replace(inlineSub[0], "").trim();
      } else {
        const quoteMatch = bodyText.match(/[“「]([^”」]+)[”」]/);
        if (quoteMatch) {
          subtitleText = quoteMatch[1].trim();
        } else {
          subtitleText = bodyText.replace(/^[，。；：\s]+/, "").slice(0, 38);
        }
      }

      const [camPart, locPart] = bracketMeta.includes("·")
        ? bracketMeta.split("·").map((s) => s.trim())
        : [bracketMeta, ""];

      const shortAction = bodyText
        .split(/[，。！？；]/)[0]
        ?.trim()
        .slice(0, 12);
      const cleanTitle =
        locPart && shortAction
          ? `${locPart}·${shortAction}`
          : bracketMeta || shortAction || `分镜 ${idx}`;

      current = {
        sceneId: `SC${String(idx).padStart(3, "0")}`,
        title: cleanTitle,
        cameraHint: camPart || "",
        durationSec: 6,
        locationHint: locPart || "",
        narrative: bodyText,
        audioCue: bodyText.includes("雨")
          ? "雨夜环境声、脚步声与戏剧悬疑配乐"
          : "电影感环境音效与情绪配乐",
        subtitleText,
      };
      flushCurrent();
      continue;
    }

    // 2. Match Markdown or SC001 scene headers
    const headerMatch =
      line.match(
        /^#{2,4}\s*(SC\d{3}|第[一二三四五六七八九十\d]+[场镜幕]?)\s*([^\n（(]*?)(?:[（(]([^）)]*)[）)])?$/i,
      ) ??
      line.match(/^(SC\d{3})[\s:：]+([^\n（(]*?)(?:[（(]([^）)]*)[）)])?$/i);

    if (headerMatch) {
      flushCurrent();
      const rawId = headerMatch[1].toUpperCase();
      const idx = blocks.length + 1;
      const sceneId = rawId.startsWith("SC")
        ? rawId
        : `SC${String(idx).padStart(3, "0")}`;
      const rawTitle = (headerMatch[2] || `分场 ${idx}`).trim();
      const meta = headerMatch[3] || "";
      const durMatch = meta.match(/(\d+)\s*s|(\d+)\s*秒/i);
      const durationSec = durMatch ? Number(durMatch[1] || durMatch[2]) : 6;
      const locMatch = meta.match(/场景[:：]\s*([^|｜]+)/);
      const locationHint = locMatch ? locMatch[1].trim() : "";

      current = {
        sceneId,
        title: rawTitle,
        cameraHint: "",
        durationSec: Math.max(3, Math.min(15, durationSec)),
        locationHint,
        narrative: "",
        audioCue: "自然环境音与情绪配乐",
        subtitleText: "",
      };
      continue;
    }

    if (current) {
      const field = line.match(
        /^(角色|景别|机位|运镜|动作|视频提示词)[:：]\s*(.+)$/,
      );
      if (field) {
        const [, name, value] = field;
        switch (name) {
          case "角色":
            current.characterNames = value
              .split(/[、,，]/)
              .map((item) => item.trim());
            break;
          case "景别":
            current.cameraHint = value;
            break;
          case "机位":
            current.cameraAngle = value;
            break;
          case "运镜":
            current.cameraMovement = value;
            break;
          case "视频提示词":
            current.videoPrompt = value;
            break;
          case "动作":
            narrativeBuffer.push(value);
            break;
        }
        continue;
      }
      const audioMatch = line.match(/^(?:音效|Audio|SFX)[:：]\s*(.+)$/i);
      if (audioMatch) {
        current.audioCue = audioMatch[1].trim();
        continue;
      }
      const subMatch = line.match(
        /^(?:字幕|台词|旁白|Subtitle|Dialogue)[:：]\s*(.+)$/i,
      );
      if (subMatch) {
        current.subtitleText = subMatch[1].trim();
        continue;
      }
      narrativeBuffer.push(line);
    }
  }
  flushCurrent();

  // 3. Fallback: split clean story lines if no headers or numbered items
  if (blocks.length === 0) {
    const candidateLines = scriptText
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(
        (l) =>
          l &&
          !l.startsWith("#") &&
          !l.startsWith("【") &&
          !l.startsWith("- ") &&
          !l.match(/^(角色设定|场景设定|分场剧情|人物设定)[:：]?$/),
      );

    const storyLines =
      candidateLines.length > 1 ? candidateLines.slice(1) : candidateLines;

    storyLines.slice(0, 8).forEach((para, idx) => {
      const shortTitle =
        para.split(/[，。！？：]/)[0]?.slice(0, 14) || `分镜 ${idx + 1}`;
      blocks.push({
        sceneId: `SC${String(idx + 1).padStart(3, "0")}`,
        title: shortTitle,
        cameraHint: "",
        durationSec: 6,
        locationHint: idx % 2 === 0 ? "主外景" : "主内景",
        narrative: para,
        audioCue: "电影感环境音效与柔和配乐",
        subtitleText: para.slice(0, 38),
      });
    });
  }

  return blocks;
}

function parseCharactersFromScript(scriptText: string): CharacterCard[] {
  const lines = scriptText.replace(/\r\n/g, "\n").split("\n");
  const parsed: CharacterCard[] = [];
  let inCharSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(?:【?角色设定】?|【?人物设定】?)[:：]?$/.test(line)) {
      inCharSection = true;
      continue;
    }
    if (/^(?:【?场景设定】?|【?分场剧情】?|#{1,3}\s)/.test(line)) {
      inCharSection = false;
    }
    if (line.startsWith("- ") || line.startsWith("• ")) {
      const content = line
        .slice(2)
        .trim()
        .replace(/\s*[（(](?:CHAR|LOC)-\d+[）)](?=[:：])/, "");
      const m = content.match(
        /^([^（(：:]+?)(?:[（(]([^）)]+)[）)]|[:：]\s*(.+))$/,
      );
      if (m && (inCharSection || parsed.length < 4)) {
        const rawName = m[1].trim();
        const desc = (m[2] || m[3] || "").trim();
        // Skip if this bullet belongs to location section
        if (!inCharSection && /(巷|室|街|店|台|寺|林)/.test(rawName)) {
          continue;
        }
        const parts = desc
          .split(/[，,、]/)
          .map((s) => s.trim())
          .filter(Boolean);
        const speciesOrAge = parts[0] || "核心角色";
        const wardrobe = parts.slice(1).join("，") || desc;
        const idx = parsed.length + 1;
        parsed.push({
          characterId: `CHAR-0${idx}`,
          name: rawName,
          roleType: idx === 1 ? "protagonist" : "supporting",
          speciesOrAge,
          summary: `${rawName}（${desc}）`,
          identityAnchors: `${rawName}, ${speciesOrAge}, ${wardrobe}, consistent facial structure and expressive eyes across all shots`,
          negativePrompt:
            "inconsistent clothing, face morphing, deformed limbs, blurry details",
          voiceStyle: idx === 1 ? "自然清晰的主角声线" : "富有层次的对手戏声线",
          looks: [
            {
              lookId: `LOOK-0${idx}-DEFAULT`,
              name: "标准剧集造型",
              description: wardrobe,
              costumeAnchors: wardrobe,
            },
          ],
        });
      }
    }
  }

  if (parsed.length > 0) return parsed;

  return [
    {
      characterId: "CHAR-MAIN-01",
      name: "第一主角",
      roleType: "protagonist",
      speciesOrAge: "核心叙事主角",
      summary: "由剧本自动拆解提取的第一主角设定卡。",
      identityAnchors:
        "consistent facial features and expressive eyes, signature protagonist outfit, natural cinematic lighting across all shots",
      negativePrompt:
        "inconsistent clothing, deformed limbs, blurry face, cartoon flat shading",
      voiceStyle: "自然富有感染力的戏剧人声",
      looks: [
        {
          lookId: "LOOK-MAIN-DEFAULT",
          name: "主场景标准造型",
          description: "贯穿单集短剧的主造型锚点。",
          costumeAnchors:
            "signature consistent outfit and accessories matching the script setting",
        },
      ],
    },
    {
      characterId: "CHAR-SUPP-02",
      name: "对手戏角色",
      roleType: "supporting",
      speciesOrAge: "重要互动角色",
      summary: "与主角形成情感或戏剧张力的互动角色设定卡。",
      identityAnchors:
        "distinctive secondary character appearance, expressive posture, consistent wardrobe colors and lighting rim",
      negativePrompt: "face morphing, extra fingers, low resolution",
      voiceStyle: "温和清晰的配角声线",
      looks: [
        {
          lookId: "LOOK-SUPP-DEFAULT",
          name: "标准互动造型",
          description: "对手戏角色的固定服装与外貌特征。",
          costumeAnchors:
            "clean consistent wardrobe contrasting subtly with protagonist",
        },
      ],
    },
  ];
}

function parseLocationsFromScript(
  scriptText: string,
  blocks: ParsedSceneBlock[],
): LocationCard[] {
  const lines = scriptText.replace(/\r\n/g, "\n").split("\n");
  const parsed: LocationCard[] = [];
  let inLocSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^【?场景设定】?[:：]?$/.test(line)) {
      inLocSection = true;
      continue;
    }
    if (/^(?:【?分场剧情】?|#{1,3}\s|\d+[\.、])/.test(line)) {
      inLocSection = false;
    }
    if (inLocSection && (line.startsWith("- ") || line.startsWith("• "))) {
      const content = line
        .slice(2)
        .trim()
        .replace(/\s*[（(](?:CHAR|LOC)-\d+[）)](?=[:：])/, "");
      const m = content.match(
        /^([^（(：:]+?)(?:[（(]([^）)]+)[）)]|[:：]\s*(.+))$/,
      );
      if (m) {
        const locName = m[1].trim();
        const desc = (m[2] || m[3] || "").trim();
        const idx = parsed.length + 1;
        parsed.push({
          locationId: `LOC-0${idx}`,
          name: locName,
          timeOfDay: locName.includes("夜") ? "深夜 / 夜景" : "戏剧时刻",
          weather: locName.includes("雨") ? "降雨 / 潮湿反光" : "电影氛围环境",
          summary: `${locName}（${desc}）`,
          visualAnchors: `${locName}, ${desc}, cinematic spatial depth, consistent architectural geometry`,
          lightingMood: desc.includes("暖")
            ? "暖琥珀色实用光源与柔和环境暗部交织"
            : "高反差电影级戏剧光效，突出空间层次与空气感",
          views: [
            {
              viewId: `VIEW-0${idx}-MAIN`,
              direction: "主叙事镜头机位",
              description: desc,
              lightingMood: "固定色温与主光方向",
            },
          ],
        });
      }
    }
  }

  if (parsed.length === 0) {
    const uniqueHints = Array.from(
      new Set(blocks.map((b) => b.locationHint).filter(Boolean)),
    );
    uniqueHints.slice(0, 3).forEach((hint, i) => {
      const idx = i + 1;
      parsed.push({
        locationId: `LOC-0${idx}`,
        name: hint,
        timeOfDay: hint.includes("夜") ? "夜晚" : "戏剧光时刻",
        weather: hint.includes("雨") ? "暴雨 / 积水反光" : "氛围光影",
        summary: `从分场剧本自动提取的场景：${hint}`,
        visualAnchors: `${hint}, cinematic environment details, volumetric lighting, realistic depth of field`,
        lightingMood: hint.includes("雨")
          ? "冷蓝雨幕与城市霓虹/路灯高反差光效"
          : "电影级戏剧主光与柔和轮廓光",
        views: [
          {
            viewId: `VIEW-0${idx}-MAIN`,
            direction: "主叙事机位",
            description: `${hint}标准镜头空间`,
            lightingMood: "恒定场景色温锁",
          },
        ],
      });
    });
  }

  if (parsed.length > 0) return parsed;

  return [
    {
      locationId: "LOC-SCENE-EXT",
      name: "主叙事场景（外景）",
      timeOfDay: "夜景 / 戏剧时刻",
      weather: "电影氛围光影",
      summary: "剧本拆解生成的主外景空间，固定建筑结构与色温对比。",
      visualAnchors:
        "cinematic urban or natural exterior environment, rich depth of field, volumetric atmospheric lighting",
      lightingMood: "电影感冷暖对比光效，主光突出人物眼神与轮廓",
      views: [
        {
          viewId: "VIEW-SCENE-EXT-01",
          direction: "主叙事机位视角",
          description: "兼具环境交代与人物情绪特写的标准景深视角。",
          lightingMood: "柔和戏剧性侧逆光",
        },
      ],
    },
  ];
}

function resolveCameraSpecFromHint(hint: string, index: number) {
  const cameraPresets = [
    {
      shot: "中近景 (Medium Close-Up)",
      angle: "平视视角 (Eye-Level)",
      move: "缓慢推进 (Slow Push-In)",
    },
    {
      shot: "中景 (Medium Shot)",
      angle: "微侧视角 (Three-Quarter)",
      move: "轻微横摇 (Gentle Pan)",
    },
    {
      shot: "近景特写 (Close-Up)",
      angle: "低机位平视 (Low Eye-Level)",
      move: "跟随运镜 (Tracking)",
    },
    {
      shot: "全景拉远 (Wide Pull-Back)",
      angle: "平视远景 (Wide Eye-Level)",
      move: "缓慢拉远 (Smooth Pull-Back)",
    },
  ];
  const fallback = cameraPresets[index % cameraPresets.length];
  if (!hint) return fallback;

  let shot = fallback.shot;
  let angle = fallback.angle;
  let move = fallback.move;

  if (hint.includes("大远景") || hint.includes("远景")) {
    shot = "远景 (Wide Shot)";
  } else if (hint.includes("全景")) {
    shot = "全景 (Full Shot)";
  } else if (hint.includes("中近景")) {
    shot = "中近景 (Medium Close-Up)";
  } else if (hint.includes("中景")) {
    shot = "中景 (Medium Shot)";
  } else if (hint.includes("近景")) {
    shot = "近景 (Medium Close-Up)";
  } else if (hint.includes("特写")) {
    shot = "特写 (Close-Up)";
  }

  if (hint.includes("过肩")) {
    angle = "过肩镜头 (Over-the-Shoulder)";
  } else if (hint.includes("俯")) {
    angle = "高机位俯拍 (High-Angle)";
  } else if (hint.includes("仰")) {
    angle = "低机位仰拍 (Low-Angle)";
  }

  if (hint.includes("拉远")) {
    move = "缓慢拉远 (Smooth Pull-Back)";
  } else if (hint.includes("推")) {
    move = "缓慢推进 (Slow Push-In)";
  }

  return { shot, angle, move };
}

export function breakdownScriptDeterministic(
  scriptText: string,
  existingState?: DramaProjectState,
): BreakdownResult {
  const isCardboardHouse = scriptText.trim() === CARDBOARD_HOUSE_SCRIPT.trim();

  const parsedBlocks = parseSceneBlocksFromScript(scriptText);

  if (isCardboardHouse) {
    const characters = createCardboardHouseCharacters();
    const locations = createCardboardHouseLocations();
    const baseShots = createCardboardHouseShots(characters, locations);

    const updatedShots: ShotItem[] = baseShots.map((baseShot, idx) => {
      const block =
        parsedBlocks.find((b) => b.sceneId === baseShot.sceneId) ??
        parsedBlocks[idx];
      const prevShot = existingState?.shots.find(
        (s) => s.shotId === baseShot.shotId,
      );
      const subtitleText = block?.subtitleText || baseShot.subtitleText;
      const audioCue = block?.audioCue || baseShot.audioCue;
      const durationSec = block?.durationSec || baseShot.durationSec;
      const mergedShot: ShotItem = {
        ...baseShot,
        title: block?.title ? `${block.title}` : baseShot.title,
        durationSec,
        audioCue,
        subtitleText,
        version: prevShot?.version ?? baseShot.version,
        videoFileName: prevShot?.videoFileName ?? baseShot.videoFileName,
        videoSha256: prevShot?.videoSha256 ?? baseShot.videoSha256,
        videoSizeBytes: prevShot?.videoSizeBytes ?? baseShot.videoSizeBytes,
        lastProvider: prevShot?.lastProvider ?? baseShot.lastProvider,
        visualGrade: prevShot?.visualGrade ?? baseShot.visualGrade,
        motionEffect: prevShot?.motionEffect ?? baseShot.motionEffect,
        compiledPrompt: "",
      };
      mergedShot.compiledPrompt = compileShotPromptWithAnchors(
        mergedShot,
        characters,
        locations,
      );
      return mergedShot;
    });

    return {
      title: "《纸箱小屋》",
      subtitle: "EP01《雨夜来客》",
      genre: "都市治愈 / 萌宠温情",
      characters,
      locations,
      shots: updatedShots,
      usedAgentSession: false,
    };
  }

  // Extract drama title & subtitle from first line or 《...》
  const firstLine =
    scriptText
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .find(Boolean) || "";
  const bookTitleMatch = firstLine.match(/(《[^》]+》)\s*([^\n（(]*)/);
  const mdTitleMatch = firstLine.match(/^#+\s*([^\n]+)/);
  const extractedTitle = bookTitleMatch
    ? bookTitleMatch[1].trim()
    : mdTitleMatch
      ? mdTitleMatch[1].trim()
      : "自定义短剧剧目";
  const extractedSubtitle =
    bookTitleMatch && bookTitleMatch[2]?.trim()
      ? bookTitleMatch[2].trim()
      : `共 ${parsedBlocks.length} 镜 · AI 结构化分镜工程`;

  const characters = parseCharactersFromScript(scriptText);
  const locations = parseLocationsFromScript(scriptText, parsedBlocks);

  const now = new Date().toISOString();
  const shots: ShotItem[] = parsedBlocks.map((block, index) => {
    const shotNum = index + 1;
    const shotId = `SHOT-${String(shotNum).padStart(3, "0")}`;
    const cam = resolveCameraSpecFromHint(block.cameraHint, index);
    const matchedLoc =
      locations.find(
        (l) => block.locationHint && l.name.includes(block.locationHint),
      ) || locations[index % locations.length];
    const cast = characters.filter((character) => {
      const name = character.name.split(/[（(]/)[0].trim();
      return block.characterNames
        ? block.characterNames.includes(name)
        : block.narrative.includes(name);
    });
    const locationId = matchedLoc.locationId;
    const locationViewId =
      matchedLoc.views?.[0]?.viewId || `${locationId}-VIEW`;

    const sentences = block.narrative
      .split(/[，。；]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const firstBeat = sentences[0] || block.narrative.slice(0, 32);
    const lastBeat =
      sentences.length > 1
        ? sentences[sentences.length - 1]
        : `镜头完成${cam.move}，画面情绪定格`;

    const shotItem: ShotItem = {
      shotId,
      order: shotNum,
      sceneId: block.sceneId,
      title: block.title,
      durationSec: block.durationSec,
      cameraShot: cam.shot,
      cameraAngle: block.cameraAngle || cam.angle,
      cameraMovement: block.cameraMovement || cam.move,
      characterIds: cast.map((character) => character.characterId),
      characterLookId: cast[0]?.looks[0]?.lookId || "",
      locationId,
      locationViewId,
      startFrameDesc: `${firstBeat}。`,
      endFrameDesc: `${lastBeat}。`,
      actionBeats: sentences.length
        ? sentences
        : [firstBeat, lastBeat].filter(Boolean),
      videoPrompt:
        block.videoPrompt ||
        `Cinematic short drama shot (${block.sceneId} - ${block.title}). ${block.narrative}`,
      compiledPrompt: "",
      negativePrompt:
        "blurry, low quality, deformed limbs, watermark, text artifacts",
      audioCue: block.audioCue,
      subtitleText: block.subtitleText,
      visualGrade: "default",
      motionEffect: "default",
      status: "ready",
      version: 1,
      videoFileName: `${shotId}.mp4`,
      videoSha256: "",
      videoSizeBytes: 0,
      updatedAt: now,
      lastProvider: "studio-breakdown",
    };
    shotItem.compiledPrompt = compileShotPromptWithAnchors(
      shotItem,
      characters,
      locations,
    );
    return shotItem;
  });

  return {
    title: extractedTitle,
    subtitle: extractedSubtitle,
    genre: scriptText.includes("悬疑")
      ? "悬疑反转"
      : scriptText.includes("古风")
        ? "古风奇幻"
        : "都市治愈",
    characters,
    locations,
    shots,
    usedAgentSession: false,
  };
}

export function syncAllShotsWithConsistencyAnchors(
  state: DramaProjectState,
): DramaProjectState {
  const now = new Date().toISOString();
  const updatedShots = state.shots.map((shot) => ({
    ...shot,
    compiledPrompt: compileShotPromptWithAnchors(
      shot,
      state.characters,
      state.locations,
    ),
  }));
  return {
    ...state,
    shots: updatedShots,
    updatedAt: now,
  };
}

export function generateScriptFromIdea(options: {
  idea: string;
  genre?: string;
  visualStyle?: string;
  shotCount?: number;
}): string {
  const rawIdea =
    options.idea.trim() ||
    "深夜末班地铁上，主角收到一条来自十分钟后的自己的求救视频";
  const shotCount = Math.max(3, Math.min(8, Number(options.shotCount) || 6));
  const genre =
    options.genre?.trim() ||
    (rawIdea.includes("修仙") ||
    rawIdea.includes("剑") ||
    rawIdea.includes("古")
      ? "古风奇幻 / 东方武侠"
      : rawIdea.includes("赛博") ||
          rawIdea.includes("未来") ||
          rawIdea.includes("AI") ||
          rawIdea.includes("太空")
        ? "科幻赛博 / 悬疑脑洞"
        : rawIdea.includes("猫") ||
            rawIdea.includes("狗") ||
            rawIdea.includes("温暖") ||
            rawIdea.includes("治愈")
          ? "都市治愈 / 温情短剧"
          : "高能悬疑 / 反转短剧");
  const visualStyle =
    options.visualStyle?.trim() ||
    "电影级写实与戏剧光影 (Cinematic Live-Action)";

  // Derive a punchy drama title from the idea
  const titleMatch = rawIdea.match(/《([^》]+)》/);
  let shortTitle = titleMatch ? titleMatch[1] : "";
  if (!shortTitle) {
    if (rawIdea.includes("地铁")) shortTitle = "末班地铁的十分钟";
    else if (rawIdea.includes("外卖") || rawIdea.includes("修仙"))
      shortTitle = "赛博御剑闪送员";
    else if (
      rawIdea.includes("怀表") ||
      rawIdea.includes("古董") ||
      rawIdea.includes("时间")
    )
      shortTitle = "时隙古董店";
    else if (rawIdea.includes("电梯")) shortTitle = "第14层折叠空间";
    else {
      const cleaned =
        rawIdea
          .replace(/^[我想拍一个关于：:\s]+/, "")
          .split(/[，。！？；,\s]/)[0] || "未知信号";
      shortTitle = cleaned.slice(0, 8);
    }
  }

  // Extract or assign protagonist & secondary character & core location
  const isSciFi =
    genre.includes("赛博") ||
    rawIdea.includes("赛博") ||
    rawIdea.includes("未来");
  const isWuxia =
    genre.includes("古风") || rawIdea.includes("古") || rawIdea.includes("剑");
  const protagonistName = isWuxia ? "沈离" : isSciFi ? "林零" : "陈默";
  const partnerName = isWuxia
    ? "玄衣客"
    : isSciFi
      ? "全息信使·零号"
      : "神秘同行者·苏澜";
  const mainLocation = rawIdea.includes("地铁")
    ? "深夜末班地铁车厢"
    : rawIdea.includes("顶层") || rawIdea.includes("摩天")
      ? "霓虹摩天大楼顶层停机坪"
      : rawIdea.includes("古董")
        ? "雾夜旧街古董钟表店"
        : isWuxia
          ? "残月孤峰与古亭"
          : "午夜霓虹街角与密闭空间";
  const subLocation = `${mainLocation}·核心对峙区`;

  const shotTemplates = [
    {
      cam: "远景",
      loc: mainLocation,
      title: "开篇悬念·空间建立",
      narrative: `${mainLocation}内光影明暗交错，${protagonistName}独自置身其中。围绕「${rawIdea.slice(0, 36)}」的异常征兆悄然浮现，空气骤然紧绷。`,
      sub: `一切发生得毫无征兆——${rawIdea.slice(0, 22)}。`,
    },
    {
      cam: "中近景",
      loc: mainLocation,
      title: "异象触发·神情骤变",
      narrative: `镜头推近${protagonistName}的侧脸，冷暖交替的戏剧主光映亮瞳孔。${protagonistName}发现了关键线索，手指微颤，试图确认眼前的异常现象。`,
      sub: `${protagonistName}：这不可能……为什么会在这个时间出现？`,
    },
    {
      cam: "特写",
      loc: mainLocation,
      title: "核心道具·细节放大",
      narrative: `极近距微距特写对焦核心信物与线索细节，画面呈现出强烈的视觉反差与光影脉冲，倒计时般的压迫感瞬间拉满。`,
      sub: "线索已经锁定，留给他的时间不多了。",
    },
    {
      cam: "中景",
      loc: subLocation,
      title: "对手登场·双人对峙",
      narrative: `阴影处传来脚步声，${partnerName}缓步走入高反差光区，与${protagonistName}形成越肩对峙构图，双方视线在空中交锋。`,
      sub: `${partnerName}：你终于发现了，但这只是今晚的第一层真相。`,
    },
    {
      cam: "近景特写",
      loc: subLocation,
      title: "情绪爆发·正反打推进",
      narrative: `镜头快速推进至${protagonistName}与${partnerName}的眼神特写，背景虚化为流动的氛围光斑，呼吸感手持运镜强化戏剧冲突。`,
      sub: `${protagonistName}：如果规则可以改写，我绝不接受既定的结局！`,
    },
    {
      cam: "全景",
      loc: subLocation,
      title: "高能反转·悬念收尾",
      narrative: `镜头从${subLocation}骤然拉远至宏大全景，光影发生戏剧性翻转，「${rawIdea.slice(0, 24)}」的终极反转正式揭晓，留下强烈钩子。`,
      sub: `《${shortTitle}》—— 当真相浮出水面，真正的博弈才刚刚开始。`,
    },
    {
      cam: "中近景",
      loc: mainLocation,
      title: "暗线伏笔·神秘回眸",
      narrative: `余波未平，${partnerName}在远处光影交界处驻足回望，手中握着决定下一集命运的隐藏信物。`,
      sub: `${partnerName}：下一站，我们还会再见的。`,
    },
    {
      cam: "远景",
      loc: mainLocation,
      title: "宿命定格·片尾余韵",
      narrative: `大远景俯拍整个${mainLocation}，霓虹与夜色交织成电影感宽银幕画幅，主角身影融入光影深处。`,
      sub: `第一集完 · 敬请期待下集展开`,
    },
  ];

  const selectedShots = shotTemplates.slice(0, shotCount);
  const totalSec = selectedShots.length * 6;

  const sceneLines = selectedShots
    .map(
      (s, i) =>
        `### SC${String(i + 1).padStart(3, "0")} ${s.title} (时长: 6s | 场景: ${s.loc})\n【${s.cam}·${s.loc}】${s.narrative}\n音效：电影级戏剧氛围音与低频脉冲配乐\n台词：${s.sub}`,
    )
    .join("\n\n");

  return [
    `# 《${shortTitle}》 EP001 《创意首集》`,
    `题材：${genre} | 画风：${visualStyle} | 目标时长：${totalSec} 秒`,
    `核心创意：${rawIdea}`,
    ``,
    `【人物设定】`,
    `- ${protagonistName} (CHAR-01)：26岁核心主角，五官立体分明，眼神专注且富有故事感，身穿符合「${genre}」设定的标志性深色质感外衣，跨镜头保持面部与服装100%一致。`,
    `- ${partnerName} (CHAR-02)：神秘对手戏关键人物，气场冷峻鲜明，身穿高辨识度风衣与标志性配饰，与主角形成强烈视觉张力。`,
    ``,
    `【场景设定】`,
    `- ${mainLocation} (LOC-01)：核心主场景，空间纵深感极强，采用「${visualStyle}」冷暖双色温戏剧布光，环境细节丰富。`,
    `- ${subLocation} (LOC-02)：高潮对手戏空间，高反差侧逆光与体积雾气交织，突出人物轮廓与情绪张力。`,
    ``,
    `---`,
    ``,
    sceneLines,
  ].join("\n");
}

export function reviseScriptWithInstruction(
  scriptText: string,
  instruction: string,
): { updatedScript: string; summary: string } {
  const cleanInst = instruction.trim();
  const blocks = parseSceneBlocksFromScript(scriptText);

  if (
    cleanInst.includes("增加") ||
    cleanInst.includes("新增") ||
    cleanInst.includes("加一镜")
  ) {
    const nextIdx = blocks.length + 1;
    const scId = `SC${String(nextIdx).padStart(3, "0")}`;
    const newBlock = [
      ``,
      `### ${scId} 导演新增高能特写 (时长: 6s | 场景: 核心场景)`,
      `【特写·高能戏剧镜头】根据导演修改意见「${cleanInst}」新增的关键分镜：镜头急速推近捕捉核心动作与眼神变化，光影强烈反差。`,
      `音效：骤然收紧的心跳声与重低音转场`,
      `台词：这一刻，所有的伏笔终于连成了线！`,
    ].join("\n");
    return {
      updatedScript: `${scriptText.trim()}\n${newBlock}\n`,
      summary: `已按指令「${cleanInst}」在剧本末尾新增第 ${nextIdx} 镜（${scId}），并重新拆解分镜表。`,
    };
  }

  // Otherwise enrich targeted shot or ending in scriptText
  const lines = scriptText.replace(/\r\n/g, "\n").split("\n");
  let modified = false;
  const shotMatch = cleanInst.match(/第?\s*(\d+)\s*[镜场]/);
  const targetNum = shotMatch ? parseInt(shotMatch[1], 10) : blocks.length;
  const targetHeader = `SC${String(Math.max(1, targetNum)).padStart(3, "0")}`;

  const updatedLines: string[] = [];
  let inTarget = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(targetHeader)) {
      inTarget = true;
      updatedLines.push(line);
      continue;
    }
    if (inTarget && line.startsWith("### SC")) {
      inTarget = false;
    }
    if (inTarget && (line.startsWith("台词：") || line.startsWith("字幕："))) {
      updatedLines.push(`${line} （导演精修：${cleanInst.slice(0, 28)}）`);
      modified = true;
      inTarget = false;
      continue;
    }
    updatedLines.push(line);
  }

  if (!modified) {
    updatedLines.push(
      `\n### SC${String(blocks.length + 1).padStart(3, "0")} 反转新篇 (时长: 6s | 场景: 核心场景)\n【近景特写】响应导演指令「${cleanInst}」：画面光影反转，主角展现出意料之外的抉择。\n台词：真正的答案，从一开始就藏在暗处。`,
    );
  }

  return {
    updatedScript: updatedLines.join("\n"),
    summary: `已根据指令「${cleanInst}」互动更新剧本与分镜结构表。`,
  };
}
