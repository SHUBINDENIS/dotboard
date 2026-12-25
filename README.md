# Dotboard

**A dashboard for dots. See what yours is waiting for, and answer everything in one go.**

[Open Dotboard](https://shubindenis.github.io/dotboard/) or read this [in Russian](README.ru.md).

<p>
  <img src="docs/images/needs-you.png" width="31%" alt="A huge yellow dot with eyes fills the phone screen. It says: Bee needs you, and shows two questions with answer buttons.">
  <img src="docs/images/answered.png" width="31%" alt="Both questions are answered. The dot is small, the page says: Bee can go on, and shows one reply to copy.">
  <img src="docs/images/several.png" width="31%" alt="Three dots: a big green one needs you, a small pink one is working, a small blue one has finished.">
</p>

The size is the message. A dot that needs you fills the screen, and every answer makes it smaller. A small dot is fine without you.

<img src="docs/images/wide.png" alt="The same board on a wide dark screen: a whole yellow ball with questions, the lists of current and finished work beside it.">

## The problem

Dots are ChatGPT's agents that keep working in the background. A dot stops when it needs its person: OpenAI [lists](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs) approvals, sign-ins, security codes and purchases. The request sits inside the task it belongs to, and one [guide](https://agentmsgr.com/blog/chatgpt-dot-not-working/) names silent stalls first among the complaints it collected.

Dotboard answers one question: does anything need me?

## Use it

1. Send this to your dot once. The page has a button that copies it.

```text
Keep a board for me. When I say "board", send me one link and nothing else:
https://shubindenis.github.io/dotboard/#BOARD

BOARD is a short text in this form, with every space written as + and every new line as %0A:

Bee, yellow, 2026-12-25 14:30
? The refund letter to the airline is ready. Send it? [Send / Not yet]
~ Comparing three flats in Lisbon
. Moved the standup to 10:30

The first line is your name, your colour, and the date and time in my time zone.
? is anything that waits for me: approvals, sign-ins, choices, missing details. Put short answers in brackets.
~ is what you are working on. A full stop is what you finished since the last board.

List everything that waits for me, even if you have already asked. One short line each, in the language I use with you. Never include passwords, codes or card numbers.
```

2. Say "board". The dot answers with a link.
3. Tap your answers, copy them and paste them into the chat.

## A board is text

```text
Bee, yellow, 2026-12-25 14:30
? The refund letter to the airline is ready. Send it? [Send / Not yet]
? Sign in to the bank so I can read the March statement
~ Comparing three flats in Lisbon
. Moved the standup to 10:30
```

| A line starts with | It means |
|---|---|
| `?` | The dot needs you. Short answers go in brackets. Without them the page offers Yes and No, or Done and Not now |
| `~` | The dot is working on it |
| `.` | The dot has finished it |

The first line is a name, then a colour and a time if you like. Another name starts another dot. A board older than a day is shown asleep and without buttons.

Anything that can write text can keep a board, so it works for other agents, and for people.

## Three ways to open a board

| Way | When to use it |
|---|---|
| A link: the page's address, `#`, and the text with spaces as `+` and new lines as `%0A` | Every day. It takes one tap on a phone |
| Text pasted into the page | The dot sent text instead of a link |
| A file next to your own copy of the page: `<body data-board="board.txt">` | Something keeps that file up to date. The page reads it once a minute and keeps the answers you have already tapped |

## Privacy

- The board is the part of the address after `#`. Browsers do not send that part to a server.
- The page loads nothing, stores nothing, and has a security policy that lets it run only its own code.
- The link is the board. Anyone who has it can read it, so treat it like the message it came in. The instruction tells the dot to leave out passwords, codes and card numbers.
- A board is always shown as plain text. It cannot add links, pictures or code.

## Limits

- An answer here is a message, not a permission. ChatGPT still asks you itself before purchases, sign-ins and deletions.
- The page shows what the dot wrote. If the dot forgets a question, so does the board.
- It has not been tried with a live dot yet. The format and the page are tested, a real dot's obedience is not.
- It is unofficial. Dots and ChatGPT belong to OpenAI, which has no part in this project.

## How it is built

The app is one HTML file of 30 KB with no dependencies, no build step and no server. Open it from a disk or put it on any host.

```bash
npm test        # Node 22 or later; the page tests drive the Chrome you already have
npm run seal    # after editing index.html: renews its security policy
```

| What is checked | How |
|---|---|
| The format | 12 tests, including text that a chat app has turned into lists or encoded twice |
| The page | 11 tests in real Chrome: the whole answer flow, six screen sizes, contrast, reduced motion, hostile boards, no requests |
| The rules above | Tests fail if the page gains a dependency, stores data, or if this file shows an outdated instruction |

Checked on 25 December 2026 on macOS with Chrome 159. The layout and the answer flow were also checked in the system WebKit, the engine of Safari. A real phone has not been tested.

[MIT](LICENSE)
