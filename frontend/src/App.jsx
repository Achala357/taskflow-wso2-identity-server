
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ListTodo,
  Clock3,
  CheckCircle2,
  Plus,
  Trash2,
  RefreshCw,
  ClipboardList,
  Circle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import "./App.css";
import { useAsgardeo } from "@asgardeo/react";
import { authenticatedRequest } from "./api";


const FILTERS = [
  { id: "all", label: "All Tasks", icon: LayoutDashboard },
  { id: "pending", label: "Pending", icon: ListTodo },
  { id: "in_progress", label: "In Progress", icon: Clock3 },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
];

const STATUS_LABELS = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
};

function App() {
  const {
  isSignedIn,
  isLoading: authLoading,
  user,
  signIn,
  signOut,
  getAccessToken,
} = useAsgardeo();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");


  useEffect(() => {
    if (authLoading || !isSignedIn) {
      return;
    }

    let active = true;

    async function initialize() {
      try {
        const response = await authenticatedRequest(
          "/tasks",
          getAccessToken
        );

        if (!response.ok) {
          throw new Error("Unable to load tasks.");
        }

        const data = await response.json();

        if (active) {
          setTasks(data);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [authLoading, isSignedIn, getAccessToken]);



  async function refreshTasks() {
    const response = await authenticatedRequest(
      "/tasks",
      getAccessToken
    );

    if (!response.ok) {
      throw new Error("Unable to refresh tasks.");
    }

    setTasks(await response.json());
  }


  async function handleRefresh() {
    setBusy(true);
    setError("");

    try {
      await refreshTasks();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function createTask(event) {
    event.preventDefault();

    if (!title.trim()) return;

    setBusy(true);
    setError("");

    try {
      const response = await authenticatedRequest(
        "/tasks",
        getAccessToken,
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Unable to create task.");
      }

      await refreshTasks();

      setTitle("");
      setDescription("");
      setFilter("all");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(taskId, status) {
    setBusy(true);
    setError("");

    try {

      const response = await authenticatedRequest(
        `/tasks/${taskId}`,
        getAccessToken,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );


      if (!response.ok) {
        throw new Error("Unable to update task.");
      }

      await refreshTasks();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteTask(taskId) {
    setBusy(true);
    setError("");

    try {

      const response = await authenticatedRequest(
        `/tasks/${taskId}`,
        getAccessToken,
        { method: "DELETE" }
      );


      if (!response.ok) {
        throw new Error("Unable to delete task.");
      }

      await refreshTasks();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    all: tasks.length,
    pending: tasks.filter(
      (task) => task.status === "pending"
    ).length,
    in_progress: tasks.filter(
      (task) => task.status === "in_progress"
    ).length,
    completed: tasks.filter(
      (task) => task.status === "completed"
    ).length,
  };

  const visibleTasks =
    filter === "all"
      ? tasks
      : tasks.filter((task) => task.status === filter);

  const completionRate = tasks.length
    ? Math.round((counts.completed / tasks.length) * 100)
    : 0;




  async function handleSignOut() {
    setTasks([]);
    setError("");
    setFilter("all");
    setTitle("");
    setDescription("");
    setLoading(true);

    try {
      await signOut();
    } catch {
      setError("Unable to sign out. Please try again.");
    }
  }


  if (authLoading) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>TaskFlow</h1>
          <p>Checking your authentication...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo">
            <ClipboardList size={32} />
          </div>

          <h1>Welcome to TaskFlow</h1>

          <p>
            Organize your tasks, track progress,
            and manage your workspace securely.
          </p>

          <button
            className="primary-button"
            onClick={() => signIn()}
          >
            Sign In with WSO2
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ClipboardList size={23} />
          </div>
          <div>
            <strong>TaskFlow</strong>
            <span>Workspace</span>
          </div>
        </div>

        <p className="sidebar-label">WORKSPACE</p>

        <nav className="navigation">
          {FILTERS.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  filter === item.id ? "active" : ""
                }`}
                onClick={() => setFilter(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                <small>{counts[item.id]}</small>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <ShieldCheck size={20} />
          <div>
            <strong>Identity Integration</strong>
            <span>WSO2 authentication coming next</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">MY WORKSPACE</p>
            <h1>Task Dashboard</h1>
            <p className="subtitle">
              Organize your work and track your progress.
            </p>
          </div>

          <div className="topbar-actions">
            <button
              className="refresh-button"
              onClick={handleRefresh}
              disabled={busy}
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            {authLoading ? (
              <span className="auth-status">
                Checking login...
              </span>
            ) : isSignedIn ? (
              <>
                <span className="auth-status">
                  Signed in: {user?.displayName || user?.username || "User"}
                </span>

                <button
                  className="auth-button logout-button"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>

              </>
            ) : (
              <button
                className="auth-button"
                onClick={() => signIn()}
              >
                Sign In
              </button>
            )}
          </div>


        </header>

        <section className="stats-grid">
          <StatCard
            title="Total Tasks"
            value={counts.all}
            icon={ClipboardList}
            tone="blue"
          />
          <StatCard
            title="Pending"
            value={counts.pending}
            icon={Circle}
            tone="orange"
          />
          <StatCard
            title="In Progress"
            value={counts.in_progress}
            icon={Clock3}
            tone="purple"
          />
          <StatCard
            title="Completed"
            value={counts.completed}
            icon={CheckCircle2}
            tone="green"
          />
        </section>

        <section className="content-grid">
          <div className="tasks-panel panel">
            <div className="panel-header">
              <div>
                <h2>
                  {filter === "all"
                    ? "All Tasks"
                    : STATUS_LABELS[filter]}
                </h2>
                <p>
                  {visibleTasks.length} task
                  {visibleTasks.length !== 1 ? "s" : ""}
                </p>
              </div>
              <ListTodo size={22} className="muted-icon" />
            </div>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            {loading ? (
              <div className="empty-state">
                Loading tasks...
              </div>
            ) : visibleTasks.length === 0 ? (
              <div className="empty-state">
                <ClipboardList size={35} />
                <h3>No tasks here yet</h3>
                <p>
                  Add your first task using the form.
                </p>
              </div>
            ) : (
              <div className="task-list">
                {visibleTasks.map((task) => (
                  <div className="task-item" key={task.id}>
                    <div className="task-main">
                      <div className="task-title-row">
                        <h3>{task.title}</h3>
                        <span
                          className={`status status-${task.status}`}
                        >
                          {STATUS_LABELS[task.status]}
                        </span>
                      </div>

                      {task.description && (
                        <p className="task-description">
                          {task.description}
                        </p>
                      )}

                      <span className="task-date">
                        Created{" "}
                        {new Date(
                          task.created_at + "Z"
                        ).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="task-actions">
                      {task.status === "pending" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            updateStatus(task.id, "in_progress")
                          }
                        >
                          Start <ArrowRight size={15} />
                        </button>
                      )}

                      {task.status === "in_progress" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            updateStatus(task.id, "completed")
                          }
                        >
                          <CheckCircle2 size={15} />
                          Complete
                        </button>
                      )}

                      {task.status === "completed" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            updateStatus(task.id, "pending")
                          }
                        >
                          Reopen
                        </button>
                      )}

                      <button
                        className="delete-button"
                        title="Delete task"
                        aria-label={`Delete ${task.title}`}
                        disabled={busy}
                        onClick={() => deleteTask(task.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="right-column">
            <section className="panel create-panel">
              <div className="panel-header">
                <div>
                  <h2>Create New Task</h2>
                  <p>What needs to get done?</p>
                </div>
                <Plus size={22} className="muted-icon" />
              </div>

              <form onSubmit={createTask}>
                <label htmlFor="task-title">Task title</label>
                <input
                  id="task-title"
                  value={title}
                  onChange={(event) =>
                    setTitle(event.target.value)
                  }
                  placeholder="e.g. Complete API integration"
                  maxLength={150}
                  required
                />

                <label htmlFor="task-description">
                  Description
                </label>
                <textarea
                  id="task-description"
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  placeholder="Add a few details..."
                  maxLength={1000}
                  rows={4}
                />

                <button
                  className="primary-button"
                  type="submit"
                  disabled={busy || !title.trim()}
                >
                  <Plus size={18} />
                  {busy ? "Please wait..." : "Create Task"}
                </button>
              </form>
            </section>

            <section className="panel progress-panel">
              <h2>Your Progress</h2>
              <p>Keep up the momentum!</p>

              <div className="progress-heading">
                <strong>{completionRate}%</strong>
                <span>Completed</span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${completionRate}%` }}
                />
              </div>

              <p className="progress-note">
                {counts.completed} of {counts.all} tasks completed
              </p>
            </section>
          </div>
        </section>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, tone }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={21} />
      </div>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default App;
