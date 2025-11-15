require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(express.json());

// Supabase server client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// -------------------------------------------------------
// TEST ROUTE
// -------------------------------------------------------

app.get("/", (req, res) => {
  res.send("Pomodoro Backend Running ✔");
});

// -------------------------------------------------------
// TASKS API
// -------------------------------------------------------

app.post("/tasks/add", async (req, res) => {
  const { user_id, title, tag, time_limit_minutes, scheduled_time } = req.body;

  const { data, error } = await supabase.from("tasks").insert([
    {
      user_id,
      title,
      tag,
      time_limit_minutes,
      scheduled_time,
    },
  ]);

  if (error) return res.status(400).json({ error });
  res.json({ success: true, task: data });
});

app.get("/tasks/:user_id", async (req, res) => {
  const user_id = req.params.user_id;

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", user_id);

  if (error) return res.status(400).json({ error });
  res.json(data);
});

app.post("/tasks/complete/:id", async (req, res) => {
  const task_id = req.params.id;

  const { data, error } = await supabase
    .from("tasks")
    .update({
      is_completed: true,
      completed_at: new Date(),
    })
    .eq("id", task_id)
    .select();

  if (error) return res.status(400).json({ error });

  const user_id = data[0].user_id;

  await supabase
    .from("rabbit_progress")
    .update({ progress_score: supabase.raw("progress_score + 1") })
    .eq("user_id", user_id);

  res.json({ success: true, task: data });
});

// -------------------------------------------------------
// SESSIONS API
// -------------------------------------------------------

app.post("/sessions/start", async (req, res) => {
  const { user_id, task_id, type } = req.body;

  const { data, error } = await supabase.from("sessions").insert([
    { user_id, task_id, type, start_time: new Date() },
  ]);

  if (error) return res.status(400).json({ error });
  res.json({ success: true, session: data });
});

app.post("/sessions/end/:id", async (req, res) => {
  const session_id = req.params.id;

  const { data, error } = await supabase
    .from("sessions")
    .update({
      end_time: new Date(),
    })
    .eq("id", session_id)
    .select();

  if (error) return res.status(400).json({ error });

  const start = new Date(data[0].start_time);
  const end = new Date();
  const duration = Math.round((end - start) / 60000);

  await supabase
    .from("sessions")
    .update({ duration_minutes: duration })
    .eq("id", session_id);

  res.json({ success: true, updated: true });
});

// -------------------------------------------------------
// QUOTE OF THE DAY
// -------------------------------------------------------

app.get("/quote/today", async (req, res) => {
  const today = new Date().getDate();

  const { data, error } = await supabase.from("quotes").select("*");

  if (error) return res.status(400).json({ error });

  const quote = data[today % data.length];
  res.json(quote);
});

// -------------------------------------------------------

app.listen(process.env.PORT, () => {
  console.log("Server running on port " + process.env.PORT);
});
