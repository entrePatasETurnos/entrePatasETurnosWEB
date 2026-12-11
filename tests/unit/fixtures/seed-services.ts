/**
 * The `GET /v1/services` answer on a fresh installation: the initial price list of API spec 046
 * (entrePatasETurnosAPI migration V20__service_prices.sql), 17 services and 55 prices.
 */

type RawPrice = [size: string | null, coat: string | null, unit: string, value: Record<string, unknown>];

const fixed = (amountCents: number) => ({ kind: "fixed", amountCents });
const range = (minCents: number, maxCents: number) => ({ kind: "range", minCents, maxCents });
const onRequest = { kind: "on_request" };

const SIZES = ["small", "medium", "large", "giant"];
const COATS = ["short", "double", "long"];

let priceId = 0;

function service(id: number, code: string, name: string, description: string | null, prices: RawPrice[]) {
  return {
    id,
    code,
    name,
    description,
    prices: prices.map(([size, coat, unit, value]) => ({ id: ++priceId, size, coat, unit, value })),
  };
}

/** Sizes × coats, amounts in reais row by row. */
function grid(unit: string, reais: number[][]): RawPrice[] {
  return SIZES.flatMap((size, i) => COATS.map((coat, j): RawPrice => [size, coat, unit, fixed(reais[i][j] * 100)]));
}

function bySize(unit: string, reais: number[]): RawPrice[] {
  return reais.map((amount, i): RawPrice => [SIZES[i], null, unit, fixed(amount * 100)]);
}

export function seedServices() {
  priceId = 0;
  return {
    categories: [
      {
        category: "daycare",
        name: "Creche",
        services: [
          service(1, "daycare-essential", "Plano Essencial", "1x na semana. Socialização com monitoria técnica e gasto de energia.", [
            [null, null, "month", range(28000, 45000)],
          ]),
          service(2, "daycare-evolution", "Plano Evolution", "2x na semana. Inclusão de reforço de comandos básicos na rotina diária.", [
            [null, null, "month", range(58000, 82000)],
          ]),
          service(3, "daycare-elite", "Plano Elite", "Frequência livre. Check-up comportamental mensal e plano de atividades VIP.", [
            [null, null, "month", range(85000, 135000)],
          ]),
          service(4, "daycare-day", "Diária de creche", null, bySize("day", [55, 65, 80])),
          service(5, "daycare-behavioural", "Creche para cães com problema comportamental", "Atendimento personalizado conforme avaliação.", [
            [null, null, "day", onRequest],
          ]),
        ],
      },
      {
        category: "grooming",
        name: "Banho & Tosa",
        services: [
          service(6, "bath", "Banho", null, grid("service", [[50, 60, 70], [70, 80, 90], [90, 100, 110], [110, 120, 130]])),
          service(7, "bath-package", "Pacote de 4 banhos", null, grid("package", [[160, 200, 240], [240, 280, 320], [320, 360, 400], [400, 440, 480]])),
          service(8, "full-grooming", "Tosa completa", null, bySize("service", [60, 60, 70, 70])),
          service(9, "hygienic-grooming", "Tosa higiênica", null, bySize("service", [20, 20, 30, 30])),
          service(10, "nail-trim", "Corte de unhas avulso", null, [[null, null, "service", fixed(1000)]]),
          service(11, "detangling", "Desembolo de pelos", null, bySize("service", [20, 20, 30, 30])),
          service(12, "hair-removal", "Remoção de pelos", null, bySize("service", [30, 30, 40, 40])),
        ],
      },
      {
        category: "hotel",
        name: "Hotel",
        services: [
          service(13, "hotel-standard", "Hospedagem Padrão", "Dormitórios e rotina de exercícios coletivos.", [[null, null, "day", range(9000, 12000)]]),
          service(14, "hotel-educational", "Hospedagem Educativa", "Inclui 1 hora de treino individualizado por dia de estadia.", [
            [null, null, "day", fixed(17000)],
          ]),
          service(15, "hotel-long-stay", "Long Stay (7+ dias)", "Relatório diário e manutenção comportamental intensiva.", [[null, null, "day", fixed(12500)]]),
          service(16, "hotel-by-size", "Hospedagem por tamanho", null, bySize("day", [80, 95, 125])),
          service(17, "hotel-behavioural", "Hospedagem para cães com problemas comportamentais", "Precificação na avaliação.", [
            [null, null, "day", onRequest],
          ]),
        ],
      },
    ],
    _links: { self: { href: "/v1/services", method: "GET" } },
  };
}
