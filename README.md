# 🏺 Group Chat Archaeologist

**Paste a group chat into OpenClaw. It tells you what everyone really agreed to, what changed, and what was never agreed at all.**

> Jason: "Since we all agreed on steamboat, I'm buying the RM329 pot tonight"
>
> ❌ Never agreed. Jason suggested it and one person said it "sounds nice".

OpenClaw reads the chat and finds the proposals and answers. A small script then checks that every quote is real and applies fixed rules:

| Status | Rule |
|---|---|
| Decided | At least 2 other people agreed, and nobody's latest word is an objection |
| Replaced | A later decision that was itself agreed took its place |
| Never actually decided | Someone proposed it, but too few people agreed |
| Still disputed | Someone's latest word is an objection |

## Install

You need [OpenClaw](https://docs.openclaw.ai/start/getting-started) with a working model. Nothing else.

**Windows:** double-click `1-INSTALL.cmd`.

**macOS or Linux:** run this in the project folder.

```bash
mkdir -p ~/.openclaw/workspace/skills ~/.openclaw/workspace/dig-site/inbox
cp -r skills/group-chat-archaeologist ~/.openclaw/workspace/skills/
cp sample/01-december-chat.txt ~/.openclaw/workspace/dig-site/inbox/
```

## Try the sample

The family in it is fictional.

1. Run `openclaw dashboard` and send: **Use the group-chat-archaeologist skill to dig through the inbox.**
2. Two weeks pass. Double-click `2-ADD-SECOND-CHAT.cmd`, or copy `sample/02-two-weeks-later.txt` into the same inbox folder.
3. Send the same message again. It should review only the 4 new messages and warn Jason about the pot.

`dig-site/museum.html` in the workspace shows every find with its evidence.

## Use your own chat

- **Short chat:** in WhatsApp Web, select the messages, copy them, and paste them into OpenClaw with *"Use the group-chat-archaeologist skill. What did we agree?"*
- **Long chat:** use WhatsApp's **Export chat**, without media, and put the `.txt` file in `dig-site/inbox/`.

Keep one group per workspace, and stick to one method for each group: a pasted message and its exported copy can be counted as two. Before trying your own chat, delete the `dig-site` folder to clear the sample.

## Limits

- It does not connect to WhatsApp. It drafts replies but does not send them.
- Emoji reactions may not be in the text, so a 👍 reaction does not count.
- The script proves that a quote exists in the saved text. It cannot prove that the model understood it, so check the evidence.
- With a hosted model, the chat goes to that provider. Ask your group first, or use a local model.

## Test

```bash
npm test
```

The tests use `sample/finds-1.json` and `sample/finds-2.json`. These were written by hand as test data. They are not recorded OpenClaw output.
