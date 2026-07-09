from flask import Flask, request, jsonify, session
from flask_cors import CORS
import sqlite3
from flask import send_from_directory
import os
import shutil
from werkzeug.security import generate_password_hash, check_password_hash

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

CORS(app, supports_credentials=True)

# ─── DATABASE ───
DB_PATH = "database2.db"
TEMP_DB_PATH = "/tmp/database2.db"

def get_db():
    # If running in Vercel environment (where /tmp is writable and the root directory is read-only)
    if os.environ.get("VERCEL") or os.environ.get("NOW_REGION"):
        if not os.path.exists(TEMP_DB_PATH):
            if os.path.exists(DB_PATH):
                shutil.copy(DB_PATH, TEMP_DB_PATH)
        conn = sqlite3.connect(TEMP_DB_PATH)
    else:
        conn = sqlite3.connect(DB_PATH)
        
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    cur = conn.cursor()

    # USERS TABLE (Upgraded with last_name and salary)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        first_name TEXT,
        last_name TEXT,
        salary REAL DEFAULT 0
    )
    """)

    # BUDGETS TABLE
    cur.execute("""
    CREATE TABLE IF NOT EXISTS budgets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        category TEXT,
        amount REAL,
        UNIQUE(user_id, category),
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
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
        category TEXT,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    """)

    # Migrations for existing user table columns (if database already existed)
    try:
        cur.execute("ALTER TABLE users ADD COLUMN last_name TEXT")
    except sqlite3.OperationalError:
        pass
    try:
        cur.execute("ALTER TABLE users ADD COLUMN salary REAL DEFAULT 0")
    except sqlite3.OperationalError:
        pass

    conn.commit()
    conn.close()

init_db()

# ─── AUTH ───

@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    try:
        conn = get_db()
        cur = conn.cursor()
        user = cur.execute(
            "SELECT id, email, first_name, last_name, salary FROM users WHERE id=?",
            (user_id,)
        ).fetchone()
        conn.close()

        if not user:
            session.clear()
            return jsonify({"error": "User not found"}), 404

        return jsonify({
            "id": user[0],
            "email": user[1],
            "first_name": user[2],
            "last_name": user[3] if user[3] is not None else "",
            "salary": user[4]
        })
    except Exception as e:
        print("Auth Me Error:", e)
        return jsonify({"error": "Something went wrong"}), 500


@app.route("/api/auth/signup", methods=["POST"])
def signup():
    data = request.json

    email = data.get("email")
    password = data.get("password")
    first = data.get("first")
    last = data.get("last", "")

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

        # 🔒 Hash password before saving
        hashed_pwd = generate_password_hash(password)

        # ✅ Insert new user
        cur.execute(
            "INSERT INTO users (email, password, first_name, last_name) VALUES (?, ?, ?, ?)",
            (email, hashed_pwd, first, last)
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

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    try:
        conn = get_db()
        cur = conn.cursor()

        user = cur.execute(
            "SELECT id, email, password, first_name, last_name, salary FROM users WHERE email=?",
            (email,)
        ).fetchone()

        if user and check_password_hash(user[2], password):
            session["user_id"] = user[0]
            return jsonify({
                "message": "Login success",
                "first_name": user[3]
            })
        else:
            return jsonify({"error": "Invalid credentials"}), 401
    except Exception as e:
        print("Login Error:", e)
        return jsonify({"error": "Something went wrong"}), 500
    finally:
        conn.close()


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})


# ─── USER SETTINGS (SALARY & BUDGETS) ───

@app.route("/api/user/salary", methods=["POST"])
def update_salary():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.json
    salary = data.get("salary")

    if salary is None:
        return jsonify({"error": "Salary value is required"}), 400

    try:
        salary_val = float(salary)
        if salary_val < 0:
            return jsonify({"error": "Salary cannot be negative"}), 400
    except ValueError:
        return jsonify({"error": "Invalid salary format"}), 400

    try:
        conn = get_db()
        cur = conn.cursor()
        cur.execute("UPDATE users SET salary=? WHERE id=?", (salary_val, user_id))
        conn.commit()
        conn.close()
        return jsonify({"message": "Salary updated", "salary": salary_val})
    except Exception as e:
        print("Update Salary Error:", e)
        return jsonify({"error": "Something went wrong"}), 500


@app.route("/api/budgets", methods=["GET"])
def get_budgets():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    try:
        conn = get_db()
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT category, amount FROM budgets WHERE user_id=?",
            (user_id,)
        ).fetchall()
        conn.close()

        budgets = {row[0]: row[1] for row in rows}
        return jsonify(budgets)
    except Exception as e:
        print("Get Budgets Error:", e)
        return jsonify({"error": "Something went wrong"}), 500


@app.route("/api/budgets", methods=["POST"])
def update_budget():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.json
    category = data.get("category")
    amount = data.get("amount")

    if not category:
        return jsonify({"error": "Category is required"}), 400

    if amount is None:
        return jsonify({"error": "Amount is required"}), 400

    try:
        amount_val = float(amount)
        if amount_val < 0:
            return jsonify({"error": "Amount cannot be negative"}), 400
    except ValueError:
        return jsonify({"error": "Invalid amount format"}), 400

    try:
        conn = get_db()
        cur = conn.cursor()

        # Try to update first, if not exists insert
        existing = cur.execute(
            "SELECT id FROM budgets WHERE user_id=? AND category=?",
            (user_id, category)
        ).fetchone()

        if existing:
            cur.execute(
                "UPDATE budgets SET amount=? WHERE user_id=? AND category=?",
                (amount_val, user_id, category)
            )
        else:
            cur.execute(
                "INSERT INTO budgets (user_id, category, amount) VALUES (?, ?, ?)",
                (user_id, category, amount_val)
            )

        conn.commit()
        conn.close()
        return jsonify({"message": "Budget updated", "category": category, "amount": amount_val})
    except Exception as e:
        print("Update Budget Error:", e)
        return jsonify({"error": "Something went wrong"}), 500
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
    
    
