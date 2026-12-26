export class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

function isValidCpf(value) {
  if (/^(\d)\1+$/.test(value)) return false;

  const digitAt = (length, weight) => {
    const sum = value
      .slice(0, length)
      .split("")
      .reduce((total, digit, index) => total + Number(digit) * (weight - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return (
    digitAt(9, 10) === Number(value[9]) &&
    digitAt(10, 11) === Number(value[10])
  );
}

function isValidCnpj(value) {
  if (/^(\d)\1+$/.test(value)) return false;

  const calculateDigit = (digits, weights) => {
    const sum = digits
      .split("")
      .reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const firstDigit = calculateDigit(value.slice(0, 12), [
    5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2,
  ]);
  const secondDigit = calculateDigit(value.slice(0, 12) + firstDigit, [
    6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2,
  ]);

  return (
    firstDigit === Number(value[12]) &&
    secondDigit === Number(value[13])
  );
}

export function validateCustomer(input) {
  if (!input || typeof input !== "object") {
    throw new InputError("Preencha seus dados para continuar.");
  }

  const fullName =
    typeof input.fullName === "string" ? input.fullName.trim().replace(/\s+/g, " ") : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const documentDigits =
    typeof input.document === "string" ? input.document.replace(/\D/g, "") : "";

  if (fullName.length > 120 || fullName.split(" ").filter(Boolean).length < 2) {
    throw new InputError("Informe seu nome e sobrenome.");
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new InputError("Informe um e-mail válido.");
  }

  const documentType =
    documentDigits.length === 11
      ? "CPF"
      : documentDigits.length === 14
        ? "CNPJ"
        : null;
  const validDocument =
    documentType === "CPF"
      ? isValidCpf(documentDigits)
      : documentType === "CNPJ"
        ? isValidCnpj(documentDigits)
        : false;

  if (!validDocument) {
    throw new InputError("Informe um CPF ou CNPJ válido.");
  }

  const [firstName, ...lastNames] = fullName.split(" ");

  return {
    firstName,
    lastName: lastNames.join(" "),
    email,
    documentType,
    document: documentDigits,
  };
}
