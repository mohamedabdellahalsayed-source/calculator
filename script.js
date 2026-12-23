const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");
const historyEl = document.getElementById("history");

let expression = "";
let finished = false; // هل آخر ضغطة كانت "=" ؟

const symbols = { "*": "×", "/": "÷", "-": "−" };
const pretty = (text) => text.replace(/(?<!e)[*/-]/g, (op) => symbols[op]);
const isOperator = (char) => ["+", "-", "*", "/"].includes(char);

// بتحسب العملية مع أولوية الضرب والقسمة (من غير eval)
function calculate(text) {
    const tokens = text.match(/(\d+\.?\d*|\.\d+)(e[+-]?\d+)?%?|[+\-*/]/g) || [];
    const terms = [];
    let op = "+";
    let sign = 1;
    let expectNumber = true;

    for (const token of tokens) {
        if (isOperator(token)) {
            if (expectNumber) {
                if (token === "-") sign = -1;
            } else {
                op = token;
                expectNumber = true;
            }
            continue;
        }
        const percent = token.endsWith("%");
        let value = parseFloat(token) * sign;
        if (percent) value /= 100;

        if (op === "*") terms[terms.length - 1] *= value;
        else if (op === "/") terms[terms.length - 1] /= value;
        else {
            // 200 + 10% = 220
            if (percent && terms.length) value *= terms.reduce((a, b) => a + b, 0);
            terms.push(op === "-" ? -value : value);
        }
        sign = 1;
        expectNumber = false;
    }
    const total = terms.reduce((a, b) => a + b, 0);
    return parseFloat(total.toPrecision(12));
}

function render() {
    expressionEl.textContent = pretty(expression);
    const preview = calculate(expression);
    resultEl.textContent = Number.isFinite(preview) ? preview : "لا يمكن القسمة على صفر";
}

function add(value) {
    // بعد "=" لو كتبت رقم نبدأ من جديد
    if (finished && !isOperator(value) && value !== "%") expression = "";
    finished = false;

    const last = expression.slice(-1);
    const currentNumber = expression.split(/[+\-*/]/).pop();

    if (isOperator(value)) {
        if (expression === "" && value !== "-") return;
        if (isOperator(last)) {
            // نسمح بالسالب بعد الضرب والقسمة، غير كده نبدّل العلامة
            if (value === "-" && (last === "*" || last === "/")) expression += value;
            else if (expression.length > 1) expression = expression.replace(/[+\-*/]+$/, "") + value;
        } else expression += value;
    } else if (value === ".") {
        if (currentNumber.includes(".") || currentNumber.includes("%")) return;
        expression += currentNumber === "" ? "0." : ".";
    } else if (value === "%") {
        if (/[\d.]$/.test(last)) expression += value;
    } else {
        if (last === "%") return;
        expression += value;
    }
    render();
}

function clearAll() {
    expression = "";
    finished = false;
    render();
}

function deleteLast() {
    expression = finished ? "" : expression.slice(0, -1);
    finished = false;
    render();
}

function equals() {
    if (finished || !/[\d.%]$/.test(expression)) return;
    const result = calculate(expression);
    if (!Number.isFinite(result)) return;

    savedHistory.unshift({ text: `${pretty(expression)} = ${result}`, result });
    savedHistory = savedHistory.slice(0, 50); // آخر 50 عملية
    saveHistory();
    renderHistory();

    expressionEl.textContent = pretty(expression) + " =";
    resultEl.textContent = result;
    expression = String(result);
    finished = true;
}

// ---------- سجل العمليات المحفوظ ----------
const STORAGE_KEY = "calculator-history";
let savedHistory = [];
try {
    savedHistory = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
} catch {
    savedHistory = [];
}

const clearHistoryButton = document.createElement("button");
clearHistoryButton.type = "button";
clearHistoryButton.textContent = "مسح السجل";
clearHistoryButton.style.cssText = "background:none;text-decoration:underline;margin-top:8px";
historyEl.after(clearHistoryButton);

clearHistoryButton.addEventListener("click", () => {
    savedHistory = [];
    saveHistory();
    renderHistory();
});

function saveHistory() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(savedHistory));
    } catch {
        // لو التخزين مقفول، السجل يفضل لحد ما تقفل التطبيق
    }
}

function renderHistory() {
    historyEl.replaceChildren();
    for (const entry of savedHistory) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.textContent = entry.text;
        button.addEventListener("click", () => {
            expression = String(entry.result);
            finished = true;
            render();
        });
        item.appendChild(button);
        historyEl.appendChild(item);
    }
    clearHistoryButton.hidden = savedHistory.length === 0;
}

renderHistory();

document.querySelector(".keys").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { action, value } = button.dataset;

    if (action === "clear") clearAll();
    else if (action === "delete") deleteLast();
    else if (action === "equals") equals();
    else add(value);
});

// التحكم بالكيبورد
document.addEventListener("keydown", (event) => {
    const key = event.key;
    if (event.ctrlKey || event.metaKey) return;

    if (/^[\d+\-*/.%]$/.test(key)) add(key);
    else if (key === "Enter" || key === "=") equals();
    else if (key === "Backspace") deleteLast();
    else if (key === "Escape") clearAll();
    else return;
    event.preventDefault();
});

document.getElementById("theme").addEventListener("click", () => {
    document.body.classList.toggle("dark");
});

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js");
}
// ---------- زرار إظهار وإخفاء السجل ----------
const historySection = document.querySelector(".history");
historySection.hidden = true;

const toggleHistoryButton = document.createElement("button");
toggleHistoryButton.type = "button";
toggleHistoryButton.textContent = "إظهار السجل";
toggleHistoryButton.style.cssText =
    "width:100%;margin-top:16px;padding:10px;border-radius:12px;background:var(--key)";
historySection.before(toggleHistoryButton);

toggleHistoryButton.addEventListener("click", () => {
    historySection.hidden = !historySection.hidden;
    toggleHistoryButton.textContent = historySection.hidden ? "إظهار السجل" : "إخفاء السجل";
});