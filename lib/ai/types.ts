export interface AiContextFile {
  path: string;
  content: string;
}

export interface AiChatContext {
  projectName: string;
  template?: string;
  activePath: string | null;
  activeContent: string | null;
  selection: string | null;
  pinnedFiles: AiContextFile[];
  tree: string[];
  pinnedPaths?: string[];
}

export interface AiChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AiChatRequestBody {
  messages: AiChatMessage[];
  context: AiChatContext;
  model?: string;
}
