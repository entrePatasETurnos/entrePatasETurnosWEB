/** Fixed content for the public home's health tip and the tutor area's daily-log example. */

export type HealthTip = { title: string; text: string };

/** The tip shown on the public home, under "Dicas para saúde do seu cão". */
export const healthTip: HealthTip = {
  title: "Água fresca e passeios nas horas frescas",
  text:
    "Na seca de Brasília, deixe sempre água limpa e fresca à vontade e troque ao longo do dia. " +
    "Prefira passear antes das 10h ou depois das 17h: se o asfalto estiver quente demais para encostar " +
    "o dorso da mão por 7 segundos, está quente demais para as patas do seu cão. Língua muito vermelha, " +
    "ofegância intensa ou apatia são sinais para procurar o veterinário.",
};

export type DayExample = {
  dogName: string;
  subtitle: string;
  entries: { time: string; text: string }[];
  teamNote: string;
};

/** An illustration of the daily log in the app, not real data. */
export const dayExample: DayExample = {
  dogName: "Thor",
  subtitle: "Hospedagem · Hoje",
  entries: [
    { time: "07:30", text: "Chegou animado e tomou café da manhã" },
    { time: "09:30", text: "Passeio e brincadeiras no pátio" },
    { time: "13:00", text: "Soneca depois do almoço" },
    { time: "20:00", text: "Remédio da alergia tomado" },
  ],
  teamNote: "Ele está ótimo, mandamos fotos!",
};
