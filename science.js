export function calculate(text, degrees) {
  const tokens =
    text
      .toLowerCase()
      .replaceAll("×", "*")
      .replaceAll("÷", "/")
      .replaceAll("π", "pi")
      .match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/g) || [];
  let i = 0;
  const check = (v) => {
    if (!v) throw Error("Invalid expression");
  };
  check(tokens.length <= 128);
  function expr(min = 0) {
    let token = tokens[i++],
      value;
    if (token === "+" || token === "-")
      value = (token === "-" ? -1 : 1) * expr(3);
    else if (token === "pi" || token === "e")
      value = token === "pi" ? Math.PI : Math.E;
    else if (/^[.\d]/.test(token)) value = Number(token);
    else {
      if (token !== "(") check(tokens[i++] === "(");
      const x = expr();
      check(tokens[i++] === ")");
      const angle = degrees ? (x * Math.PI) / 180 : x;
      switch (token) {
        case "(":
          value = x;
          break;
        case "sqrt":
          value = Math.sqrt(x);
          break;
        case "sin":
          value = Math.sin(angle);
          break;
        case "cos":
          value = Math.cos(angle);
          break;
        case "tan":
          check(Math.abs(Math.cos(angle)) > 1e-14);
          value = Math.tan(angle);
          break;
        case "log":
          value = Math.log10(x);
          break;
        case "ln":
          value = Math.log(x);
          break;
        case "abs":
          value = Math.abs(x);
          break;
        case "exp":
          value = Math.exp(x);
          break;
        default:
          throw Error();
      }
    }
    check(Number.isFinite(value));
    while (i < tokens.length) {
      const op = tokens[i],
        prec = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 }[op];
      if (typeof prec !== "number" || prec < min) break;
      i++;
      const y = expr(prec + (op === "^" ? 0 : 1));
      value =
        op === "+"
          ? value + y
          : op === "-"
            ? value - y
            : op === "*"
              ? value * y
              : op === "/"
                ? value / y
                : value ** y;
      check(Number.isFinite(value));
    }
    return value;
  }
  const n = expr();
  check(i === tokens.length);
  return +n.toPrecision(14);
}
