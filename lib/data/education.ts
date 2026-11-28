const computing = new Set([
  "teknik informatika", "informatika", "ilmu informatika", "sistem informasi",
  "teknik komputer", "ilmu komputer", "teknologi informasi",
]);

const canonical = (text: string) => text.normalize("NFKC").trim().toLocaleLowerCase("id").replace(/\s+/g, " ");

export function relatedProgram(first: string, second: string) {
  return computing.has(canonical(first)) && computing.has(canonical(second));
}

export function relatedLevel(first: string, second: string) {
  const a = canonical(first);
  const b = canonical(second);
  return (a === "d4" && b === "s1") || (a === "s1" && b === "d4");
}
