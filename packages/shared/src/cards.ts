/** Índice 0 = rifa ainda sem carta sorteada. Cartas do catálogo começam em 1. */
export const UNDRAWN_CARD_INDEX = 0;

export const CARD_RARITIES = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary'
] as const;

export type CardRarity = (typeof CARD_RARITIES)[number];

export type CollectibleCard = {
  /** Índice estável no catálogo (1+). Não reutilize índices de cartas removidas. */
  index: number;
  title: string;
  description: string;
  /** Caminho público no front, ex.: `/cards/01-chip.svg` */
  image: string;
  rarity: CardRarity;
};

/**
 * Catálogo hardcoded — novas cartas via PR.
 * Índices são estáveis; não renumerar cartas já sorteadas em produção.
 */
export const COLLECTIBLE_CARDS: readonly CollectibleCard[] = [
  {
    index: 1,
    title: 'Teco Estudando',
    description:
      'Teco descobriu que estudar robótica é 10% entender o conteúdo e 90% procurar onde colocou a folha com as anotações.',
    image: '/cards/1.webp',
    rarity: 'common'
  },
  {
    index: 2,
    title: 'Teco Montador',
    description:
      'Teco não lê manuais. Ele aprende por tentativa, erro e algumas tentativas que preferia esquecer.',
    image: '/cards/2.webp',
    rarity: 'common'
  },
  {
    index: 3,
    title: 'Certamente não é o Teco',
    description:
      'Disfarçado com o uniforme dos Ratos e tentando parecer natural, Teco se infiltrou na oficina dos rivais para descobrir seus maiores segredos. O plano era perfeito: ninguém desconfiaria de um tamanduá vestido de rato. Afinal, certamente não é o Teco. 🐜🐀',
    image: '/cards/3.webp',
    rarity: 'legendary'
  },
  {
    index: 4,
    title: 'Teco Testando',
    description:
      'Todos deram um passo para trás. Teco apertou o botão. O robô fez exatamente o que ninguém esperava.',
    image: '/cards/4.webp',
    rarity: 'uncommon'
  },
  {
    index: 5,
    title: 'Teco Competidor',
    description:
      'Cinco minutos de preparação. Cinco meses de treinamento. Um único objetivo: não deixar o robô bater na primeira curva.',
    image: '/cards/5.webp',
    rarity: 'rare'
  },
  {
    index: 6,
    title: 'Teco na Arena',
    description:
      'Teco entra na arena ao lado do seu robô de combate, pronto para alguns minutos de pura pancadaria tecnológica. Rodas girando, motores rugindo e peças voando — tudo dentro das regras, é claro. Ele treinou para esse momento. O robô também. Agora só falta descobrir quem vai desmontar quem primeiro. 🤖💥🐜',
    image: '/cards/6.webp',
    rarity: 'rare'
  },
  {
    index: 7,
    title: 'Teco Torcedor',
    description:
      'Quando o robô entra na arena, Teco esquece qualquer tentativa de manter a calma. Bandeira na mão, voz no limite e coração verde, ele está pronto para apoiar a equipe até o último segundo. Afinal, “não me canso de cantar e a TT incentivar. Dale TT, Dale TT!” E se a bateria acabar, Teco continua no grito. 🐜📣🟢',
    image: '/cards/7.webp',
    rarity: 'epic'
  },
  {
    index: 8,
    title: 'Teco Vitorioso',
    description:
      'Depois de incontáveis horas de treino, ajustes de última hora e alguns momentos em que o robô decidiu seguir suas próprias ideias, finalmente chegou a hora de levantar o troféu. 🏆 Teco comemora como se tivesse planejado tudo desde o começo — porque admitir que quase perdeu uma roda na última rodada estragaria um pouco a história. Vitória, troféu e muita comemoração. Hoje, o Teco não precisa explicar o código. 🐜🤖🟢',
    image: '/cards/8.webp',
    rarity: 'legendary'
  }
] as const;

const byIndex = new Map(COLLECTIBLE_CARDS.map((c) => [c.index, c]));

export function getCardByIndex(index: number): CollectibleCard | undefined {
  if (index === UNDRAWN_CARD_INDEX) return undefined;
  return byIndex.get(index);
}

export function listCardIndexes(): number[] {
  return COLLECTIBLE_CARDS.map((c) => c.index);
}

/** Sorteio uniforme entre todos os índices do catálogo (1..N). */
export function pickRandomCardIndex(
  random: () => number = Math.random
): number {
  const indexes = listCardIndexes();
  const i = Math.floor(random() * indexes.length);
  return indexes[i]!;
}

export const RARITY_LABELS: Record<CardRarity, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Rara',
  epic: 'Épica',
  legendary: 'Lendária'
};
