/**
 * Empty initial document. InkLens ships with no sample papers, responses or charts:
 * the workspace starts with one empty project and the user imports their own Excel/CSV.
 */
export function blankDocument() {
  const now = new Date().toISOString();
  return {
    version: 2,
    revision: 0,
    createdAt: now,
    projects: [
      {
        id: "proj_main",
        name: "我的项目",
        desc: "",
        color: "#2F5D8A",
        createdAt: now,
      },
    ],
    activeProjectId: "proj_main",
    datasets: [],
    activeDatasetId: "",
    charts: [],
    activeChartId: "",
    templates: [],
    codebook: { categories: [], units: "文本/记录", version: 1, note: "" },
    codings: {},
    codingLog: [],
    memos: [],
    themes: [],
    settings: {
      theme: "auto",
      fontScale: "medium",
      chartTheme: "journal-blue",
      lastPage: "dashboard",
      preprocess: {
        stopwords: "",
        customTerms: "",
        synonyms: true,
        nounsOnly: false,
        minLen: 2,
      },
    },
    ui: { page: "dashboard" },
    demoNoticeAccepted: true,
  };
}
