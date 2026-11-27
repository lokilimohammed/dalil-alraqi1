// جداول قاعدة البيانات (تُنشأ إن لم تكن موجودة)
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, patient_name TEXT NOT NULL, phone TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'male', age INTEGER, service TEXT NOT NULL, date TEXT NOT NULL,
  start_min INTEGER NOT NULL, duration INTEGER NOT NULL, symptoms TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'booked', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT, appointment_id INTEGER, patient_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '', symptoms TEXT NOT NULL DEFAULT '[]', categories TEXT NOT NULL DEFAULT '[]',
  message TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
  visitor_id TEXT, plan TEXT NOT NULL DEFAULT '', plan_at TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS patients_visitor ON patients(visitor_id);
CREATE TABLE IF NOT EXISTS devices (visitor_id TEXT PRIMARY KEY, label TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER NOT NULL, date TEXT NOT NULL, kind TEXT NOT NULL,
  categories TEXT NOT NULL DEFAULT '[]', verses TEXT NOT NULL DEFAULT '[]', duas TEXT NOT NULL DEFAULT '[]',
  reactions TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', follow_up TEXT NOT NULL DEFAULT '',
  score INTEGER, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_patient ON sessions(patient_id);
CREATE TABLE IF NOT EXISTS progress (
  patient_id INTEGER NOT NULL, date TEXT NOT NULL, score INTEGER NOT NULL, changes TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '', PRIMARY KEY (patient_id, date));
CREATE TABLE IF NOT EXISTS checkins (
  patient_id INTEGER NOT NULL, date TEXT NOT NULL, tasks TEXT NOT NULL DEFAULT '[]', total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (patient_id, date));
`;
