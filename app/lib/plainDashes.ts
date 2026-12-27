// Proxima's replies should not use em dashes. The prompt asks for that, and this
// catches the ones the model writes anyway.
const clean = (text: string) => text
  .replace(/(^|\n|\|)([ \t]*)[—―–](?=[ \t]*(\||\n|$))/g, "$1$2-")
  .replace(/(\n)([ \t]*)[—―][ \t]*/g, "$1$2- ")
  .replace(/([.,!?:;])[ \t]*[—―][ \t]*/g, "$1 ")
  .replace(/[ \t]*[—―]+[ \t]*/g, ", ")
  .replace(/(?<=\S)[ \t]+–[ \t]+/g, ", ");

export const plainDashes = (text: string) => clean(`\n${text}`).slice(1);

/** The same for a streamed reply. A dash and the spaces around it can arrive in separate pieces. */
export function dashFilter(emit: (text: string) => void) {
  let held = "";
  let last = "\n";
  const send = (text: string) => {
    if (!text) return;
    const out = clean(last + text).slice(1);
    last = text.slice(-1);
    emit(out);
  };
  return {
    push(text: string) {
      held += text;
      const cut = held.search(/[\s—―–]*$/);
      send(held.slice(0, cut));
      held = held.slice(cut);
    },
    end() {
      send(held);
      held = "";
    },
  };
}
