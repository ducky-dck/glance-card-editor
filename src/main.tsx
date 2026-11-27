import { useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  demo,
  empty,
  divide,
  glyphs,
  layout,
  supported,
  validate,
  type Project,
  type Card,
} from "./model";
import { Files, useProject, download, escapeHtml } from "./local";
import "./styles.css";
function App() {
  const {
    project: p,
    update,
    ready,
    status,
    blocked,
  } = useProject("glance-editor-v1", empty, validate);
  const [chosen, choose] = useState(""),
    [filter, setFilter] = useState(false),
    [error, err] = useState(""),
    [preview, split] = useState<string[] | null>(null),
    [undo, setUndo] = useState<Project | null>(null);
  const [draft, setDraft] = useState<{ columns: string; rows: string } | null>(
    null,
  );
  const field = useRef<HTMLTextAreaElement>(null);
  const cache = useRef(
    new WeakMap<
      Card,
      { profile: Project["profile"]; result: ReturnType<typeof layout> }
    >(),
  );
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const active = p.cards.find((c) => c.id === chosen) ?? p.cards[0],
    i = p.cards.indexOf(active),
    computed = useMemo(
      () =>
        p.cards.map((c) => {
          const hit = cache.current.get(c);
          if (hit?.profile === p.profile) return hit.result;
          const result = layout(c.text, p.profile);
          cache.current.set(c, { profile: p.profile, result });
          return result;
        }),
      [p.cards, p.profile],
    ),
    bad = computed.filter((r) => r.extra || r.empty).length;
  function save(n: Project) {
    setUndo(null);
    split(null);
    err("");
    update(n);
  }
  function replace(n: Project) {
    save(n);
    choose(n.cards[0]?.id ?? "");
    setDraft(null);
    setNameDraft(null);
    setFilter(false);
  }
  function insert(duplicate = false) {
    if (p.cards.length >= 500) {
      err("Максимум 500 шагов");
      return;
    }
    const c = { id: crypto.randomUUID(), text: duplicate ? active.text : "" },
      cards = [...p.cards];
    cards.splice(i + 1, 0, c);
    save({ ...p, cards });
    choose(c.id);
    setFilter(false);
  }
  function edit(cards: Card[]) {
    save({ ...p, cards });
  }
  function move(d: number) {
    const cards = [...p.cards];
    [cards[i], cards[i + d]] = [cards[i + d], cards[i]];
    edit(cards);
  }
  function changeProfile(k: "columns" | "rows", s: string) {
    const fields = {
      columns: String(p.profile.columns),
      rows: String(p.profile.rows),
      ...draft,
      [k]: s,
    };
    const profile = {
      columns: Number(fields.columns),
      rows: Number(fields.rows),
    };
    try {
      validate({ ...p, profile });
      save({ ...p, profile });
      setDraft(null);
    } catch {
      setDraft(fields);
      setUndo(null);
      err("Ширина: 4–80. Высота: 1–12. Введите целое число.");
    }
  }
  function publish() {
    const sections = computed
      .map(
        (v, k) =>
          "<section" +
          (k ? " hidden" : "") +
          "><p>Шаг " +
          (k + 1) +
          " из " +
          computed.length +
          "</p><pre>" +
          escapeHtml(v.lines.join("\n")) +
          "</pre></section>",
      )
      .join("");
    download(
      "instruction.html",
      '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
        escapeHtml(p.title) +
        "</title><style>body{font:18px system-ui;background:#142623;color:#efffea;margin:8vw}pre{font:clamp(12px,3vw,28px) monospace;overflow:auto}button{padding:12px;margin-right:8px}</style><h1>" +
        escapeHtml(p.title) +
        "</h1>" +
        sections +
        '<button id="prev">Назад</button><button id="next">Дальше</button><script>const pages=[...document.querySelectorAll("section")];let i=0;function go(n){i=Math.max(0,Math.min(pages.length-1,n));pages.forEach((p,k)=>p.hidden=k!==i);prev.disabled=i===0;next.disabled=i===pages.length-1}prev.onclick=()=>go(i-1);next.onclick=()=>go(i+1);onkeydown=e=>{if(e.key==="ArrowRight")go(i+1);if(e.key==="ArrowLeft")go(i-1)};go(0)</script></html>',
      "text/html",
    );
  }
  if (!ready) return <main>Открываем проект…</main>;
  return (
    <main>
      <header>
        <b className="brand">Оптика текста</b>
        <small role="status">{status}</small>
      </header>
      {blocked && (
        <button onClick={() => location.reload()}>Открыть свежую версию</button>
      )}
      <h1>Редактор подсказок</h1>
      <p className="muted">Подготовьте короткие шаги для экрана умных очков.</p>
      <Files project={p} apply={replace} demo={demo} validate={validate} />
      <div className="panel row">
        <label>
          Название инструкции
          <input
            value={nameDraft ?? p.title}
            onChange={(e) => {
              const title = e.target.value;
              if (title.trim()) {
                setNameDraft(null);
                save({ ...p, title });
              } else setNameDraft(title);
            }}
            onBlur={() => setNameDraft(null)}
          />
        </label>
        <label>
          Знакомест в строке
          <input
            type="number"
            value={draft?.columns ?? p.profile.columns}
            onChange={(e) => changeProfile("columns", e.target.value)}
          />
        </label>
        <label>
          Строк на экране
          <input
            type="number"
            value={draft?.rows ?? p.profile.rows}
            onChange={(e) => changeProfile("rows", e.target.value)}
          />
        </label>
      </div>
      <div className="stats">
        <div>
          <small>Шагов</small>
          <b className="metric">{p.cards.length}</b>
        </div>
        <div>
          <small>Требуют правки</small>
          <b className="metric">{bad}</b>
        </div>
        <div className="row">
          {bad > 0 && (
            <button
              onClick={() =>
                choose(
                  p.cards[computed.findIndex((x) => x.empty || x.extra)].id,
                )
              }
            >
              К первой ошибке
            </button>
          )}
          <button
            className="primary"
            disabled={!p.cards.length || !!bad || !!draft || nameDraft !== null}
            onClick={publish}
          >
            Скачать карточки HTML
          </button>
        </div>
      </div>
      {error && (
        <p className="notice warn" role="alert">
          {error}
        </p>
      )}
      <div className="grid">
        <section className="panel">
          <h2>Последовательность</h2>
          <div className="row">
            <button onClick={() => insert()}>Добавить шаг</button>
            <label className="check">
              <input
                type="checkbox"
                checked={filter}
                onChange={(e) => setFilter(e.target.checked)}
              />
              Только с ошибками
            </label>
          </div>
          {p.cards.map((c, k) => {
            const r = computed[k];
            return !filter || r.extra || r.empty ? (
              <button
                key={c.id}
                className="cardbtn"
                aria-pressed={active === c}
                onClick={() => {
                  choose(c.id);
                  split(null);
                }}
              >
                <b>
                  {k + 1}. {c.text.slice(0, 44) || "Новый шаг"}
                </b>
                <span>
                  {r.empty
                    ? "Пустой шаг"
                    : r.extra
                      ? "Лишних строк: " + r.extra
                      : "Помещается"}
                </span>
              </button>
            ) : null;
          })}
          {!p.cards.length && <p>Добавьте первый шаг или загрузите демо.</p>}
        </section>
        <section className="panel">
          {active ? (
            <>
              <h2>Шаг {i + 1}</h2>
              <label>
                Исходный текст
                <textarea
                  ref={field}
                  value={active.text}
                  onChange={(e) => {
                    const t = e.target.value;
                    if (glyphs(t).length > 4000) {
                      err("Максимум 4 000 знаков");
                      return;
                    }
                    edit(
                      p.cards.map((c) =>
                        c === active ? { ...c, text: t } : c,
                      ),
                    );
                  }}
                />
              </label>
              <div className="tools">
                <button disabled={i === 0} onClick={() => move(-1)}>
                  Выше
                </button>
                <button
                  disabled={i === p.cards.length - 1}
                  onClick={() => move(1)}
                >
                  Ниже
                </button>
                <button onClick={() => insert(true)}>Дублировать</button>
                <button
                  onClick={() => {
                    if (confirm("Удалить этот шаг?"))
                      edit(p.cards.filter((c) => c !== active));
                  }}
                >
                  Удалить
                </button>
              </div>
              <div className="screen">
                <small>
                  Условный экран · {p.profile.columns} × {p.profile.rows}
                </small>
                <pre>{computed[i].visible.join("\n") || "…"}</pre>
              </div>
              <p>
                {computed[i].lines.length} стр. · доступны {p.profile.rows}
              </p>
              {!!computed[i].extra && (
                <div className="notice warn">
                  За границей экрана<pre>{computed[i].rest.join("\n")}</pre>
                </div>
              )}
              <div className="tools">
                <button
                  onClick={() => {
                    const parts = divide(
                      active.text,
                      field.current?.selectionStart ?? 0,
                    );
                    if (parts.some((x) => !x) || p.cards.length >= 500) {
                      err(
                        "Поставьте курсор между двумя фрагментами. Лимит — 500 шагов.",
                      );
                      return;
                    }
                    err("");
                    split(parts);
                  }}
                >
                  Разделить здесь
                </button>
                {undo && (
                  <button
                    onClick={() => {
                      save(undo);
                      choose(active.id);
                    }}
                  >
                    Отменить разделение
                  </button>
                )}
              </div>
              {preview && (
                <article>
                  <h3>После разделения</h3>
                  {preview.map((t, k) => (
                    <p key={k}>
                      {k + 1}. {t}
                    </p>
                  ))}
                  <button
                    onClick={() => {
                      const cards = [...p.cards];
                      cards.splice(
                        i,
                        1,
                        { ...active, text: preview[0] },
                        { id: crypto.randomUUID(), text: preview[1] },
                      );
                      edit(cards);
                      setUndo(p);
                    }}
                  >
                    Подтвердить разделение
                  </button>{" "}
                  <button onClick={() => split(null)}>Отмена</button>
                </article>
              )}
            </>
          ) : (
            <h2>Выберите шаг</h2>
          )}
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  supported ? (
    <App />
  ) : (
    <main>Для редактора нужен браузер с Intl.Segmenter.</main>
  ),
);
