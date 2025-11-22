import chalk from 'chalk';

// ==================== DATA STORE ====================
const db = {
  books: [],
  members: [],
  nextBookId: 1,
  nextMemberId: 1
};

// ==================== UTILITIES ====================
const delay = (ms = 100) => new Promise(resolve => setTimeout(resolve, ms));

// Chalk styled logger
const log = {
  success: (msg) => console.log(chalk.green.bold('✓ ') + chalk.green(msg)),
  error: (msg) => console.log(chalk.red.bold('✗ ') + chalk.red(msg)),
  info: (msg) => console.log(chalk.blue.bold('ℹ ') + chalk.blue(msg)),
  warn: (msg) => console.log(chalk.yellow.bold('⚠ ') + chalk.yellow(msg)),
  title: (msg) => console.log('\n' + chalk.bgBlue.white.bold(` ${msg} `) + '\n'),
  subtitle: (msg) => console.log(chalk.cyan.underline(msg)),
  data: (label, value) => console.log(chalk.gray(label + ': ') + chalk.white(value)),
  highlight: (msg) => console.log(chalk.magenta.bold(msg)),
  dim: (msg) => console.log(chalk.dim(msg))
};

class LibraryError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

// ==================== BOOKS CRUD ====================
async function addBook(book) {
  await delay();
  const newBook = {
    id: db.nextBookId++,
    title: book.title,
    author: book.author,
    year: book.year,
    copies: book.copies ?? 1
  };
  db.books.push(newBook);
  log.success(`Book added: "${chalk.bold(newBook.title)}" by ${newBook.author}`);
  return newBook;
}

async function getAllBooks() {
  await delay();
  return [...db.books];
}

async function getBookById(id) {
  await delay();
  const book = db.books.find(b => b.id === id);
  if (!book) throw new LibraryError(`Book with ID ${id} not found`, 'BOOK_NOT_FOUND');
  return book;
}

async function updateBook(id, updates) {
  await delay();
  const book = await getBookById(id);
  Object.assign(book, updates, { id });
  log.success(`Book ID ${id} updated`);
  return book;
}

async function deleteBook(id) {
  await delay();
  const idx = db.books.findIndex(b => b.id === id);
  if (idx === -1) throw new LibraryError(`Book with ID ${id} not found`, 'BOOK_NOT_FOUND');
  const deleted = db.books.splice(idx, 1)[0];
  log.warn(`Book deleted: "${deleted.title}"`);
  return deleted;
}

// ==================== MEMBERS CRUD ====================
async function addMember(member) {
  await delay();
  const newMember = {
    id: db.nextMemberId++,
    name: member.name,
    borrowedBooks: []
  };
  db.members.push(newMember);
  log.success(`Member added: ${chalk.bold(newMember.name)}`);
  return newMember;
}

async function getAllMembers() {
  await delay();
  return [...db.members];
}

async function getMemberById(id) {
  await delay();
  const member = db.members.find(m => m.id === id);
  if (!member) throw new LibraryError(`Member with ID ${id} not found`, 'MEMBER_NOT_FOUND');
  return member;
}

async function updateMember(id, updates) {
  await delay();
  const member = await getMemberById(id);
  Object.assign(member, updates, { id, borrowedBooks: member.borrowedBooks });
  log.success(`Member ID ${id} updated`);
  return member;
}

async function deleteMember(id) {
  await delay();
  const idx = db.members.findIndex(m => m.id === id);
  if (idx === -1) throw new LibraryError(`Member with ID ${id} not found`, 'MEMBER_NOT_FOUND');
  const deleted = db.members.splice(idx, 1)[0];
  log.warn(`Member deleted: ${deleted.name}`);
  return deleted;
}

// ==================== BORROW & RETURN ====================
async function borrowBook(memberId, bookId) {
  await delay();
  const member = await getMemberById(memberId);
  const book = await getBookById(bookId);
  
  if (book.copies < 1) {
    throw new LibraryError(`No copies available for "${book.title}"`, 'NO_COPIES');
  }
  if (member.borrowedBooks.some(b => b.bookId === bookId)) {
    throw new LibraryError(`Member already borrowed "${book.title}"`, 'ALREADY_BORROWED');
  }
  
  member.borrowedBooks.push({ bookId, borrowedAt: new Date().toISOString() });
  book.copies--;
  log.success(`${chalk.bold(member.name)} borrowed "${chalk.bold(book.title)}" ${chalk.dim(`(${book.copies} copies left)`)}`);
  return { member, book };
}

async function returnBook(memberId, bookId) {
  await delay();
  const member = await getMemberById(memberId);
  const book = await getBookById(bookId);
  
  const borrowIdx = member.borrowedBooks.findIndex(b => b.bookId === bookId);
  if (borrowIdx === -1) {
    throw new LibraryError(`Member hasn't borrowed "${book.title}"`, 'NOT_BORROWED');
  }
  
  member.borrowedBooks.splice(borrowIdx, 1);
  book.copies++;
  log.success(`${chalk.bold(member.name)} returned "${chalk.bold(book.title)}" ${chalk.dim(`(${book.copies} copies now)`)}`);
  return { member, book };
}

// ==================== SEARCH & FILTERS ====================
async function searchBooks(query) {
  await delay();
  const q = query.toLowerCase();
  const results = db.books.filter(b => 
    b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
  );
  log.info(`Search "${chalk.bold(query)}": Found ${chalk.bold(results.length)} book(s)`);
  return results;
}

async function getOverdueBooks(maxDays = 7) {
  await delay();
  const now = Date.now();
  const maxMs = maxDays * 24 * 60 * 60 * 1000;
  const overdue = [];
  
  for (const member of db.members) {
    for (const borrowed of member.borrowedBooks) {
      const elapsed = now - new Date(borrowed.borrowedAt).getTime();
      if (elapsed > maxMs) {
        const book = db.books.find(b => b.id === borrowed.bookId);
        overdue.push({
          member: { id: member.id, name: member.name },
          book: { id: book.id, title: book.title },
          borrowedAt: borrowed.borrowedAt,
          daysOverdue: Math.floor(elapsed / (24 * 60 * 60 * 1000)) - maxDays
        });
      }
    }
  }
  return overdue;
}

// ==================== DISPLAY FUNCTIONS ====================
function displayBooks(books) {
  log.subtitle('📚 Books Collection');
  if (books.length === 0) {
    log.dim('  No books found');
    return;
  }
  books.forEach(b => {
    const status = b.copies > 0 
      ? chalk.green(`${b.copies} available`) 
      : chalk.red('Out of stock');
    console.log(
      chalk.white(`  [${chalk.yellow(b.id)}] `) +
      chalk.bold(b.title) + 
      chalk.dim(` by ${b.author} (${b.year}) - `) +
      status
    );
  });
  console.log();
}

function displayMembers(members) {
  log.subtitle('👥 Members List');
  if (members.length === 0) {
    log.dim('  No members found');
    return;
  }
  members.forEach(m => {
    const borrowed = m.borrowedBooks.length;
    const status = borrowed > 0 
      ? chalk.yellow(`${borrowed} book(s) borrowed`) 
      : chalk.green('No books borrowed');
    console.log(
      chalk.white(`  [${chalk.yellow(m.id)}] `) +
      chalk.bold(m.name) + 
      chalk.dim(' - ') +
      status
    );
  });
  console.log();
}

function displayOverdue(overdueList) {
  log.subtitle('⏰ Overdue Books');
  if (overdueList.length === 0) {
    log.dim('  No overdue books');
    return;
  }
  overdueList.forEach(item => {
    console.log(
      chalk.red(`  ⚠ "${item.book.title}"`) +
      chalk.dim(` borrowed by `) +
      chalk.bold(item.member.name) +
      chalk.red.bold(` (${item.daysOverdue} days overdue)`)
    );
  });
  console.log();
}

// ==================== DEMO ====================
async function demo() {
  console.clear();
  log.title('📖 LIBRARY MANAGEMENT SYSTEM');
  
  // Add books
  log.subtitle('Adding Books...');
  const book1 = await addBook({ title: 'The Pragmatic Programmer', author: 'David Thomas', year: 2019, copies: 3 });
  const book2 = await addBook({ title: 'Clean Code', author: 'Robert Martin', year: 2008, copies: 2 });
  await addBook({ title: 'Design Patterns', author: 'Gang of Four', year: 1994, copies: 1 });
  console.log();
  
  // Add members
  log.subtitle('Adding Members...');
  const member1 = await addMember({ name: 'Alice' });
  const member2 = await addMember({ name: 'Bob' });
  console.log();
  
  // Borrow books
  log.subtitle('Borrowing Books...');
  await borrowBook(member1.id, book1.id);
  await borrowBook(member2.id, book2.id);
  console.log();
  
  // Search
  log.subtitle('Searching...');
  await searchBooks('pragmatic');
  console.log();
  
  // Return book
  log.subtitle('Returning Books...');
  await returnBook(member1.id, book1.id);
  console.log();
  
  // Display current state
  log.title('📊 CURRENT STATE');
  displayBooks(await getAllBooks());
  displayMembers(await getAllMembers());
  
  // Error handling demo
  log.title('🧪 ERROR HANDLING TEST');
  try {
    await borrowBook(999, 1);
  } catch (e) {
    log.error(`${e.message} ${chalk.dim(`[${e.code}]`)}`);
  }
  
  console.log('\n' + chalk.bgGreen.black.bold(' Demo Complete! ') + '\n');
}

// Export for ES module use
export {
  addBook, getAllBooks, getBookById, updateBook, deleteBook,
  addMember, getAllMembers, getMemberById, updateMember, deleteMember,
  borrowBook, returnBook, searchBooks, getOverdueBooks, LibraryError,
  displayBooks, displayMembers, displayOverdue, log
};

// Run demo
demo();