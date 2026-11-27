import { useEffect, useRef, useState } from "react";

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
export function useProject<T>(
  key: string,
  initial: T,
  validate: (v: unknown) => T,
) {
  const [project, setProject] = useState(initial),
    [status, setStatus] = useState("Открываем проект…"),
    [ready, setReady] = useState(false),
    [blocked, block] = useState(false);
  const db = useRef<IDBDatabase | null>(null),
    revision = useRef(0),
    queue = useRef(Promise.resolve()),
    failed = useRef(false);
  useEffect(() => {
    let live = true;
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(key, 1);
    } catch {
      setStatus("Хранилище недоступно. Скачайте копию JSON.");
      setReady(true);
      return;
    }
    req.onupgradeneeded = () => req.result.createObjectStore("project");
    req.onerror = () => {
      if (live) {
        setStatus("Хранилище недоступно. Скачайте копию JSON.");
        setReady(true);
      }
    };
    req.onsuccess = () => {
      if (!live) {
        req.result.close();
        return;
      }
      db.current = req.result;
      const read = req.result
        .transaction("project")
        .objectStore("project")
        .get("current");
      read.onsuccess = () => {
        try {
          if (read.result) {
            setProject(validate(read.result.data));
            revision.current = read.result.rev;
          }
          setStatus("Сохранение на этом устройстве");
        } catch {
          failed.current = true;
          block(true);
          setStatus("Ошибка чтения сохранённого проекта");
        }
        setReady(true);
      };
      read.onerror = () => {
        failed.current = true;
        block(true);
        setReady(true);
        setStatus("Ошибка локального хранилища");
      };
    };
    return () => {
      live = false;
      db.current?.close();
    };
  }, [key, validate]);
  function update(next: T) {
    setProject(next);
    if (!db.current || failed.current) return;
    setStatus("Сохранение…");
    queue.current = queue.current.then(
      () =>
        new Promise<void>((resolve) => {
          if (failed.current || !db.current) {
            resolve();
            return;
          }
          const tx = db.current.transaction("project", "readwrite"),
            store = tx.objectStore("project"),
            read = store.get("current");
          let conflict = false;
          read.onsuccess = () => {
            if ((read.result?.rev ?? 0) !== revision.current) {
              conflict = true;
              tx.abort();
              return;
            }
            store.put({ rev: revision.current + 1, data: next }, "current");
          };
          tx.oncomplete = () => {
            revision.current++;
            setStatus("Сохранено на этом устройстве");
            resolve();
          };
          tx.onabort = () => {
            failed.current = true;
            block(true);
            setStatus(
              conflict
                ? "Проект изменён в другой вкладке. Скачайте свои правки или откройте свежую версию."
                : "Сохранение не удалось. Скачайте JSON со своими изменениями.",
            );
            resolve();
          };
        }),
    );
  }
  return { project, update, ready, status, blocked };
}
export function Files<T>({
  project,
  demo,
  apply,
  validate,
}: {
  project: T;
  demo: T;
  apply: (p: T) => void;
  validate: (v: unknown) => T;
}) {
  const input = useRef<HTMLInputElement>(null),
    [error, setError] = useState("");
  return (
    <div className="tools">
      <button
        onClick={() => {
          if (
            confirm(
              "Заменить текущий проект демоданными? Вы можете сначала скачать JSON.",
            )
          ) {
            apply(structuredClone(demo));
            setError("");
          }
        }}
      >
        Загрузить демо
      </button>
      <button
        onClick={() =>
          download(
            "project.json",
            JSON.stringify(project, null, 2),
            "application/json",
          )
        }
      >
        Сохранить JSON
      </button>
      <button onClick={() => input.current?.click()}>Открыть JSON</button>
      <input
        ref={input}
        hidden
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            if (file.size > 4 * 1024 * 1024) throw Error("Файл больше 4 МБ");
            const p = validate(JSON.parse(await file.text()));
            if (confirm("Заменить проект данными из файла?")) apply(p);
            setError("");
          } catch (err) {
            setError("Импорт отклонён. " + (err as Error).message);
          }
        }}
      />
      {error && (
        <span role="alert" className="warn">
          {error}
        </span>
      )}
    </div>
  );
}
