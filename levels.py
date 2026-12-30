"""حساب اللفلات وتخزين النقاط (بدون أي اعتماد على ديسكورد)."""
import sqlite3

KINDS = {"chat": "chat_xp", "voice": "voice_xp"}
MAX_LEVEL = 1000


def xp_for_next(level: int) -> int:
    """النقاط المطلوبة للانتقال من هذا اللفل للي بعده."""
    return 5 * level * level + 50 * level + 100


def total_xp_for(level: int) -> int:
    return sum(xp_for_next(n) for n in range(level))


def level_from_xp(xp: int) -> tuple[int, int, int]:
    """يرجع: (اللفل، نقاطك داخل اللفل، المطلوب للفل الجاي)."""
    level = 0
    while xp >= xp_for_next(level):
        xp -= xp_for_next(level)
        level += 1
    return level, xp, xp_for_next(level)


class LevelDB:
    def __init__(self, path: str = "levels.db"):
        self.conn = sqlite3.connect(path)
        with self.conn:
            self.conn.execute(
                "CREATE TABLE IF NOT EXISTS users ("
                "guild_id INTEGER, user_id INTEGER,"
                "chat_xp INTEGER NOT NULL DEFAULT 0,"
                "voice_xp INTEGER NOT NULL DEFAULT 0,"
                "PRIMARY KEY (guild_id, user_id))"
            )

    def get_xp(self, guild_id: int, user_id: int, kind: str) -> int:
        row = self.conn.execute(
            f"SELECT {KINDS[kind]} FROM users WHERE guild_id=? AND user_id=?",
            (guild_id, user_id),
        ).fetchone()
        return row[0] if row else 0

    def set_xp(self, guild_id: int, user_id: int, kind: str, xp: int) -> None:
        col = KINDS[kind]
        with self.conn:
            self.conn.execute(
                f"INSERT INTO users (guild_id, user_id, {col}) VALUES (?, ?, ?) "
                f"ON CONFLICT(guild_id, user_id) DO UPDATE SET {col}=excluded.{col}",
                (guild_id, user_id, max(0, xp)),
            )

    def add_xp(self, guild_id: int, user_id: int, kind: str, amount: int):
        """يضيف نقاط ويرجع اللفل الجديد إذا ارتفع، وإلا None."""
        old = self.get_xp(guild_id, user_id, kind)
        self.set_xp(guild_id, user_id, kind, old + amount)
        before = level_from_xp(old)[0]
        after = level_from_xp(old + amount)[0]
        return after if after > before else None

    def change_level(self, guild_id: int, user_id: int, kind: str, delta: int) -> int:
        current = level_from_xp(self.get_xp(guild_id, user_id, kind))[0]
        new = min(MAX_LEVEL, max(0, current + delta))
        self.set_xp(guild_id, user_id, kind, total_xp_for(new))
        return new

    def top(self, guild_id: int, kind: str, limit: int = 5) -> list[tuple[int, int]]:
        col = KINDS[kind]
        return self.conn.execute(
            f"SELECT user_id, {col} FROM users WHERE guild_id=? AND {col}>0 "
            f"ORDER BY {col} DESC LIMIT ?",
            (guild_id, limit),
        ).fetchall()

    def reset_all(self, guild_id: int) -> None:
        with self.conn:
            self.conn.execute("DELETE FROM users WHERE guild_id=?", (guild_id,))
