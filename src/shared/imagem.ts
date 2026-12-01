// Redução de fotos no navegador antes do envio (leitura com IA e comprovantes).
// O envio fica rápido e cabe com folga no limite de 4,5 MB por requisição da Vercel.
// Boleto ou recibo não precisa de mais que ~2000 px no lado maior.

const REDUZIR_ACIMA = 1.5 * 1024 * 1024;
const LADO_MAXIMO = 2000;

export async function reduzirFoto(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.size <= REDUZIR_ACIMA) return arquivo;
  try {
    const imagem = await createImageBitmap(arquivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(imagem.width * escala);
    canvas.height = Math.round(imagem.height * escala);
    canvas.getContext("2d")?.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    const nome = arquivo.name.replace(/\.[^.]+$/, "") || "foto";
    return blob ? new File([blob], `${nome}.jpg`, { type: "image/jpeg" }) : arquivo;
  } catch {
    return arquivo; // Formato que o navegador não decodifica: envia como está.
  }
}
