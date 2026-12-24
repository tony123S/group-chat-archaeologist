<!-- Open the official Round 2 submission template on DEV, then paste each section in. Replace every [BRACKET] and delete this comment. Do not publish a claim you have not seen happen. -->

**Title:** We never agreed on steamboat: an OpenClaw agent that digs up what the group chat really decided

**Tags:** openclawchallenge, devchallenge, ai, productivity

## What it does

Jason is about to buy a RM329 steamboat pot because "we all agreed".

Nobody agreed. He suggested it, one aunt said it "sounds nice", and two weeks later it had become a family fact.

**Group Chat Archaeologist** is an OpenClaw skill for families and friends who plan things in group chats. It digs through the chat and sorts what it finds into four piles:

- **Decided**, with the messages that prove it
- **Replaced**, so nobody pays last week's price
- **Never actually decided**, even if everyone remembers it that way
- **Still disputed**

When someone reopens a settled question, or acts on a false memory, it drafts a kind reply with the evidence. You choose whether to send it.

[Optional: add one or two sentences about a time this really happened to you.]

## How it works

1. You paste a chat, or drop a WhatsApp export into a folder.
2. OpenClaw runs a script that reads the chat and returns only the messages it has not reviewed. It never reviews the same message twice.
3. OpenClaw reads those messages, including mixed English, Malay and Chinese. It finds proposals, agreements, objections, replacements and reopened questions.
4. A second command checks its work. Every quote must exist, word for word, in the message it cites. If one does not, nothing is saved and OpenClaw has to reread the chat.
5. The script, not the model, sets the status. By default a decision needs two other people to agree, and nobody can vote for their own idea.
6. OpenClaw remembers the finds, warns about what changed, drafts replies and rebuilds a small "museum" page.

Other entries track who owns a job or help an agent remember decisions. This one looks for agreements a group remembers but never made.

**Why not just ask a chatbot for a summary?** A summary tends to flatten old plans, new plans and rumours into one answer. This keeps a record between runs, shows its evidence, and can say "you never decided that".

## Demo

[VIDEO]

The family and all messages in the demo are fictional.

[SCREENSHOT OF THE MUSEUM PAGE]

## Track

🎁 **All I Want for Clawmas.** Group plans are a recurring headache: scrolling back, asking again, paying the wrong amount. Nobody else in the group has to install or learn anything.

## Setup

Repo: [GITHUB LINK]

The README has the install steps and a sample chat, so you can try it without using anyone's private messages.

## Limits

- You paste or export the chat yourself. It does not connect to WhatsApp.
- It drafts replies but leaves sending to you.
- The script proves that a quote is real. It cannot prove that the model understood it, so the evidence is always shown.
- With a hosted model, chat text goes to that provider. Ask your group first, or use a local model.

## Agent session

[OPTIONAL: transcript with no private data]

## Disclosures

- **Model:** [PROVIDER AND MODEL YOU USED]
- **Third-party code:** OpenClaw. The skill's script has no other dependencies.
- **Pre-existing work:** none. Built during the contest period.
- **AI assistance:** Claude helped with the idea, code, tests and a draft of this post. I ran and checked it with OpenClaw.
- **Paid services:** none required beyond whichever model you use. A local model may work, but I [HAVE / HAVE NOT] tested one.
