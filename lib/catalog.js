export const PRODUCTS = [
  {
    id: "main",
    title: "150 Receitas para Panela de Pressão Elétrica",
    description: "Receitas práticas para facilitar suas refeições do dia a dia.",
    priceCents: 1990,
    image:
      "https://i.postimg.cc/nLSsbc53/1947e879623187f41e96-banner-checkout-oficial.png",
    deliveryEnv: "DELIVERY_URL_MAIN",
    deliveryUrl:
      "https://drive.google.com/file/d/1IajD1IbdjiPsI3tDPrEDBF_f2ZADp5QV/view?usp=sharing",
    kind: "main",
  },
  {
    id: "airfryer-90",
    title: "90 Receitas para Air Fryer",
    description:
      "Prepare receitas deliciosas, rápidas e econômicas na Air Fryer.",
    priceCents: 990,
    image:
      "https://i.postimg.cc/MZQnNwYD/484f378d4fb89b6063bc-bump4-air-fryer-90-1000.jpg",
    deliveryEnv: "DELIVERY_URL_AIRFRYER",
    deliveryUrl:
      "https://drive.google.com/file/d/1Bd6M0UNTZ9JASpSNVIQwPKf8QaZBD_lk/view?usp=sharing",
    kind: "bump",
  },
  {
    id: "temperos-50",
    title: "50 Temperos, Molhos e Marinadas",
    description:
      "Temperos, molhos e marinadas caseiros para dar mais sabor às receitas.",
    priceCents: 790,
    image:
      "https://cdn.cdnwiapy.com.br/static/6a1d01f29d8cd3bbe5a28b69/7fc9ffe8d2fba54acfc2_-_bump1-50-temperos.jpg",
    deliveryEnv: "DELIVERY_URL_TEMPEROS",
    deliveryUrl:
      "https://drive.google.com/file/d/13WI4Qgfp0skL2YIBRTQzkeYNucfjpSmo/view?usp=sharing",
    kind: "bump",
  },
  {
    id: "congelamento",
    title: "Guia de Congelamento e Conservação",
    description:
      "Aprenda a congelar e conservar suas refeições do jeito certo.",
    priceCents: 690,
    image:
      "https://cdn.cdnwiapy.com.br/static/6a1d01f29d8cd3bbe5a28b69/3b409869356a1355644b_-_bump2-guia-congelamento.jpg",
    deliveryEnv: "DELIVERY_URL_CONGELAMENTO",
    deliveryUrl:
      "https://drive.google.com/file/d/11Hd0sQnC0XvC5I84tTbJaZebZdARbHVU/view?usp=sharing",
    kind: "bump",
  },
  {
    id: "porcoes",
    title: "Guia de Porções e Rendimento Inteligente",
    description:
      "Calcule porções, economize ingredientes e evite desperdícios.",
    priceCents: 590,
    image:
      "https://cdn.cdnwiapy.com.br/static/6a1d01f29d8cd3bbe5a28b69/ea3b6e4753e3cbfbedde_-_guia_inteligente_de_por%C3%A7%C3%B5es_e_rendimento%20%281%29.png",
    deliveryEnv: "DELIVERY_URL_PORCOES",
    deliveryUrl:
      "https://drive.google.com/file/d/1BbQwXlTXagoVf5uaXa3dNkR5D6iKriKh/view?usp=sharing",
    kind: "bump",
  },
];

export function buildOrder(bumpIds) {
  if (!Array.isArray(bumpIds) || bumpIds.length > PRODUCTS.length - 1) {
    throw new TypeError("Seleção de adicionais inválida.");
  }

  const availableBumps = new Set(
    PRODUCTS.filter((product) => product.kind === "bump").map((product) => product.id),
  );
  const uniqueBumpIds = new Set(bumpIds);

  if (
    uniqueBumpIds.size !== bumpIds.length ||
    bumpIds.some((id) => typeof id !== "string" || !availableBumps.has(id))
  ) {
    throw new TypeError("Seleção de adicionais inválida.");
  }

  const items = [
    PRODUCTS[0],
    ...PRODUCTS.filter((product) => uniqueBumpIds.has(product.id)),
  ];

  return {
    items,
    totalCents: items.reduce((total, product) => total + product.priceCents, 0),
  };
}
