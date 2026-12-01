// Limite seguro de tamanho de URL: descrições maiores são cortadas e completadas à mão.
const MAX_SELECTION = 6000;

/** Favorito que abre /vagas/nova com o endereço, o título e o texto selecionado na aba atual. */
export function bookmarkletCode(origin: string): string {
  const target = `${origin.replace(/\/$/, "")}/vagas/nova`;
  return (
    "javascript:(()=>{const e=encodeURIComponent;" +
    `window.open('${target}?url='+e(location.href)+'&titulo='+e(document.title)` +
    `+'&descricao='+e(String(getSelection()).slice(0,${MAX_SELECTION})),'_blank')})()`
  );
}
