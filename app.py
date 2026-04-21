from flask import Flask, request, jsonify, session
from flask_cors import CORS
from flask_session import Session
import sqlite3
from flask import send_from_directory
import os



app = Flask(__name__, static_folder='.', static_url_path='')

@app.route("/")
def home():
    if "user_id" not in session:
        return send_from_directory(".", "auth.html")
    return send_from_directory(".", "index.html")

@app.route("/auth")
def auth():
    return send_from_directory(".", "auth.html")
# ─── CONFIG ───
app.secret_key = "supersecretkey"
app.config["SESSION_TYPE"] = "filesystem"



Session(app)
CORS(app, supports_credentials=True)

# ─── DATABASE ───
def get_db():
    return sqlite3.connect("database2.db")

def init_db():
    conn = get_db()
    cur = conn.cursor()

    # USERS TABLE
    cur.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        first_name TEXT
    )
    """)

    # EXPENSES TABLE
    cur.execute("""
    CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        amount REAL,
        date TEXT,
        category TEXT
    )
    """)

    conn.commit()
    conn.close()
init_db()

# ─── AUTH ───

@app.route("/api/auth/signup", methods=["POST"])
def signup():
    data = request.json

    email = data.get("email")
    password = data.get("password")
    first = data.get("first")

    # 🔒 Basic validation
    if not email or not password or not first:
        return jsonify({"error": "All fields are required"}), 400

    try:
        conn = get_db()
        cur = conn.cursor()

        # 🔍 Check if user already exists
        existing = cur.execute(
            "SELECT id FROM users WHERE email=?",
            (email,)
        ).fetchone()

        if existing:
            return jsonify({"error": "Email already registered"}), 400

        # ✅ Insert new user
        cur.execute(
            "INSERT INTO users (email, password, first_name) VALUES (?, ?, ?)",
            (email, password, first)
        )

        conn.commit()

        # 🔥 Auto login
        session["user_id"] = cur.lastrowid

        return jsonify({
            "message": "User created",
            "first_name": first
        })

    except Exception as e:
        print("Signup Error:", e)  # for debugging logs
        return jsonify({"error": "Something went wrong"}), 500

    finally:
        conn.close()


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json
    email = data.get("email")
    password = data.get("password")

    conn = get_db()
    cur = conn.cursor()

    user = cur.execute(
        "SELECT * FROM users WHERE email=? AND password=?",
        (email, password)
    ).fetchone()

    if user:
        session["user_id"] = user[0]
        return jsonify({
    "message": "Login success",
    "first_name": user[3]  # 🔥 index depends on your table
})
    else:
        return jsonify({"error": "Invalid credentials"}), 401


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})
@app.route("/api/expenses/clear", methods=["DELETE"])
def clear_expenses():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    conn = get_db()
    cur = conn.cursor()

    cur.execute("DELETE FROM expenses WHERE user_id=?", (user_id,))
    conn.commit()

    return jsonify({"message": "All expenses cleared"})


# ─── EXPENSES ───

@app.route("/api/expenses", methods=["GET"])
def get_expenses():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    conn = get_db()
    cur = conn.cursor()

    rows = cur.execute(
        "SELECT id, name, amount, date, category FROM expenses WHERE user_id=?",
        (user_id,)
    ).fetchall()

    expenses = [
        {
            "id": r[0],
            "name": r[1],
            "amount": r[2],
            "date": r[3],
            "category": r[4]
        }
        for r in rows
    ]

    return jsonify(expenses)


@app.route("/api/expenses", methods=["POST"])
def add_expense():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.json

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        INSERT INTO expenses (user_id, name, amount, date, category)
        VALUES (?, ?, ?, ?, ?)
    """, (
        user_id,
        data["name"],
        data["amount"],
        data["date"],
        data["category"]
    ))

    conn.commit()

    return jsonify({"message": "Expense added"})


@app.route("/api/expenses/<int:id>", methods=["DELETE"])
def delete_expense(id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    conn = get_db()
    cur = conn.cursor()

    cur.execute("DELETE FROM expenses WHERE id=? AND user_id=?", (id, user_id))
    conn.commit()

    return jsonify({"message": "Deleted"})


# ─── RUN ───
if __name__ == "__main__":
    app.run()
    
    
