/**
 * What Boss says when it refuses a message, or nothing when it sends it (CONV-4).
 * A message is a command when it starts with "/" and its first word is a command
 * that Claude Code lists, so a path is sent as usual. The list here is invented
 * from the names that the requirement has.
 */
export function refusal(message: string): string | undefined {
  // Boss removes the space in front before it looks for a command.
  const [name = ""] = message.trimStart().split(/\s/);
  switch (name) {
    case "/clear":
    case "/reset":
    case "/new":
      return `Boss didn't send ${name}. It would start a session that remembers nothing, while this conversation still showed everything.`;
    case "/model":
      return "Boss didn't send /model, because it couldn't show the new model. Choose it with the model control of the message box.";
    case "/effort":
      return "Boss didn't send /effort, because it couldn't show the new level. Choose it with the effort control of the message box.";
    case "/config":
    case "/help":
    case "/login":
    case "/logout":
    case "/permissions":
      return `Boss didn't send ${name}. You can send your own skills and commands, /compact, and /context.`;
    default:
      return undefined;
  }
}
