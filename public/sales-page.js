const previewSlides = [
  {
    title: "Picadinho de Carne com Legumes",
    image:
      "https://receitadepanela.lovable.app/__l5e/assets-v1/a34d1447-2cf9-48cd-b9ed-dfda54a510cb/previa-picadinho-carne-legumes.png",
  },
  {
    title: "Carne Louca Desfiada",
    image:
      "https://receitadepanela.lovable.app/__l5e/assets-v1/502fd5b4-1167-420a-84b3-dc3848d74875/previa-carne-louca-desfiada.png",
  },
  {
    title: "Costela Suculenta na Pressão",
    image:
      "https://receitadepanela.lovable.app/__l5e/assets-v1/b394db4d-e876-4b24-9ba4-9cf03befcf06/receita-costela-pressao.png",
  },
  {
    title: "Carne de Panela com Batatas",
    image:
      "https://receitadepanela.lovable.app/__l5e/assets-v1/2414006e-277e-4f5d-ab00-2d14f4ecddca/previa-carne-panela-batatas.png",
  },
];
const checkoutUrl = "/checkout";

document
  .querySelectorAll('a[href^="https://pay.wiapy.com/"]')
  .forEach((link) => {
    link.href = checkoutUrl;
  });

const previewSection = document.querySelector(
  '[aria-labelledby="preview-material-title"]',
);

if (previewSection) {
  const activeImage = previewSection.querySelector(
    ".preview-card-active img",
  );
  const sideButtons = previewSection.querySelectorAll(".preview-card-side");
  const arrowButtons = previewSection.querySelectorAll(".preview-arrow-btn");
  const dots = [...previewSection.querySelectorAll("button[aria-label]")].filter(
    (button) => /^Pr.+via \d+:/i.test(button.getAttribute("aria-label") || ""),
  );

  if (activeImage && sideButtons.length === 2 && dots.length === previewSlides.length) {
    let activeIndex = 0;

    const renderSlide = () => {
      const previousIndex =
        (activeIndex - 1 + previewSlides.length) % previewSlides.length;
      const nextIndex = (activeIndex + 1) % previewSlides.length;
      const previous = previewSlides[previousIndex];
      const current = previewSlides[activeIndex];
      const next = previewSlides[nextIndex];

      activeImage.src = current.image;
      activeImage.alt = `Prévia da receita ${current.title}`;
      sideButtons[0].querySelector("img").src = previous.image;
      sideButtons[0].querySelector("img").alt = "";
      sideButtons[0].setAttribute(
        "aria-label",
        `Ver receita anterior: ${previous.title}`,
      );
      sideButtons[1].querySelector("img").src = next.image;
      sideButtons[1].querySelector("img").alt = "";
      sideButtons[1].setAttribute(
        "aria-label",
        `Ver próxima receita: ${next.title}`,
      );

      dots.forEach((dot, index) => {
        dot.setAttribute("aria-pressed", String(index === activeIndex));
        dot.classList.toggle("bg-primary", index === activeIndex);
        dot.classList.toggle("bg-primary/20", index !== activeIndex);
      });
    };

    sideButtons[0].addEventListener("click", () => {
      activeIndex =
        (activeIndex - 1 + previewSlides.length) % previewSlides.length;
      renderSlide();
    });
    sideButtons[1].addEventListener("click", () => {
      activeIndex = (activeIndex + 1) % previewSlides.length;
      renderSlide();
    });
    arrowButtons[0]?.addEventListener("click", () => sideButtons[0].click());
    arrowButtons[1]?.addEventListener("click", () => sideButtons[1].click());
    dots.forEach((dot, index) => {
      dot.addEventListener("click", () => {
        activeIndex = index;
        renderSlide();
      });
    });

    renderSlide();
  }
}

const planSection = document.querySelector("#planos");
if (planSection) {
  const planGrid = planSection.querySelector(":scope > .grid");
  const planCards = planGrid?.querySelectorAll(".sales-card");

  if (planGrid && planCards?.length) {
    planGrid.classList.remove("grid-cols-2");
    planGrid.classList.add("grid-cols-1");
    planCards[1]?.remove();

    const title = planCards[0].querySelector("h3");
    if (title) title.textContent = "PLANO ÚNICO";

    planCards[0].querySelectorAll("li").forEach((item) => {
      if (item.textContent.includes("Sem os 4")) item.remove();
    });

    const button = planCards[0].querySelector("a");
    if (button) {
      button.href = checkoutUrl;
      const label = button.querySelector("span");
      if (label) label.textContent = "ESCOLHER PLANO ÚNICO";
    }

    const heading = planSection.querySelector("h2");
    if (heading) heading.textContent = "GARANTA SEU ACESSO";
    const subtitle = heading?.parentElement?.querySelector("p");
    if (subtitle) subtitle.textContent = "PAGAMENTO ÚNICO";
  }
}

const textWalker = document.createTreeWalker(
  document.body,
  NodeFilter.SHOW_TEXT,
);
while (textWalker.nextNode()) {
  textWalker.currentNode.nodeValue =
    textWalker.currentNode.nodeValue?.replaceAll("R$ 16,00", "R$ 19,90") ?? "";
}

const description = document.querySelector('meta[name="description"]');
if (description) {
  description.content = description.content.replace("R$ 16,00", "R$ 19,90");
}
