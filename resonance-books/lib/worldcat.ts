type WorldCatBook = {
  title: string;
  author: string;
  isbn?: string | null;
};

const WORLDCAT_BASE_URL = "https://www.worldcat.org";

function normalizedIsbn(value: string | null | undefined): string | null {
  if (!value) return null;

  const isbn = value.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{13}$/.test(isbn)) {
    const check = isbn
      .slice(0, -1)
      .split("")
      .reduce((sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
    return (10 - (check % 10)) % 10 === Number(isbn.at(-1)) ? isbn : null;
  }

  if (/^\d{9}[\dX]$/.test(isbn)) {
    const check = isbn.split("").reduce((sum, digit, index) => {
      const value = digit === "X" ? 10 : Number(digit);
      return sum + value * (10 - index);
    }, 0);
    return check % 11 === 0 ? isbn : null;
  }

  return null;
}

/** Creates a public WorldCat lookup without asserting that a library has a copy available. */
export function worldCatUrl(book: WorldCatBook): string {
  const isbn = normalizedIsbn(book.isbn);
  if (isbn) return `${WORLDCAT_BASE_URL}/isbn/${isbn}`;

  const query = [book.title.trim(), book.author.trim()].filter(Boolean).join(" ");
  return `${WORLDCAT_BASE_URL}/search?q=${encodeURIComponent(query)}`;
}
