import { type FormEvent, useState } from "react";
import { addTask, loadTasks, saveTasks, type Task } from "./tasks";

const dueDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatDueDate(dueDate: string): string {
  const date = new Date(`${dueDate}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? dueDate : dueDateFormat.format(date);
}

export function App() {
  const [stored] = useState(() => loadTasks());
  const [tasks, setTasks] = useState<Task[]>(stored.tasks);
  const [unreadable, setUnreadable] = useState(stored.unreadable);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [tags, setTags] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The list is read again, so tasks another tab has kept since this one loaded are not saved over.
    const latest = loadTasks();
    const next = addTask(latest.tasks, { title, dueDate, tags });
    if (next === latest.tasks) return;
    if (latest.unreadable) setUnreadable(true);

    // A task that could not be kept is not shown as added; the form keeps it so the person can try again.
    if (!latest.canSave || !saveTasks(next)) {
      setSaveFailed(true);
      return;
    }

    setSaveFailed(false);
    setTasks(next);
    setTitle("");
    setDueDate("");
    setTags("");
  }

  return (
    <main>
      <h1>Ta-Da tasks</h1>

      <form aria-label="Add a task" onSubmit={handleSubmit}>
        <label>
          Title
          <input type="text" value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Due date (optional)
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </label>
        <label>
          Tags (optional, separated by commas)
          <input type="text" value={tags} onChange={(event) => setTags(event.target.value)} />
        </label>
        <button type="submit">Add task</button>
      </form>

      {unreadable && (
        <p role="status">
          Your saved list could not be read in full, so some tasks may not be shown. What was saved has been kept in this
          browser, not deleted.
        </p>
      )}

      {saveFailed && <p role="alert">Your task was not saved. The browser could not store it, so it was not added. Try again.</p>}

      {tasks.length === 0 ? (
        <p>No tasks yet.</p>
      ) : (
        <ul aria-label="Tasks">
          {tasks.map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              {task.dueDate && (
                <>
                  {" "}
                  <time dateTime={task.dueDate}>Due {formatDueDate(task.dueDate)}</time>
                </>
              )}
              {task.tags.length > 0 && (
                <ul aria-label="Tags">
                  {task.tags.map((tag, index) => (
                    <li key={index}>{tag}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
