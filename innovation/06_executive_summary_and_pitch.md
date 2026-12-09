# 6. Executive summary and 5-minute pitch (RF-IN-05)

> **Working draft.** The team should rehearse it, adapt it to their own voice, and time it
> (target: 4:30–5:00).

## 6.1 Executive summary

**EcoRAEE Cloud** is a cloud platform that tracks electronic waste device by device across a
circular-economy network: generators, collection points, a refurbishment workshop, a recycling
plant, controlled disposal, and beneficiary schools and foundations.

**Problem.** Electronic waste is one of the fastest-growing waste streams. According to the
*Global E-waste Monitor 2024*, only 22.3 % of the 62 million tonnes generated in 2022 was formally
collected and recycled. Without traceability, nobody can prove where a device ended up, whether
its data was erased, or which part of the network is the real bottleneck.

**Solution.**

- Every device gets a unique code and a full, audited history from registration to a confirmed
  final destination with evidence.
- Business rules (only certified technicians classify devices, non-recoverable devices never
  reach a school, transfers never exceed a route's capacity) are enforced **inside the database**,
  so no application bug can bypass them.
- A max-flow / min-cut model, fed with live data, shows the network's real bottleneck.

**Key finding.**

- The network processes **105 kg/month**, not the 200 kg/month its collection points could
  handle. The limit is the refurbishment workshop and its routes to beneficiaries.
- Widening those routes raises capacity by **42.9 %**.
- Losing the workshop cuts it by **57.1 %**, and then no device reaches a school.

**Responsible innovation.** The ethics analysis changed the design. Users choose between pickup
and drop-off, the public site shows only aggregates, evidence is accessible by role and purpose,
and we propose a new rule: **no device reaches a beneficiary without a certified data wipe**.

**Proposal.** A 6-month "Neighborhood Circular Network" pilot:

- community collection points run by formalized informal recyclers;
- a student-run second workshop;
- beneficiaries who state their needs and confirm the devices are actually used.

## 6.2 Pitch script (≈ 5 minutes)

**[0:00 – 0:40] Hook**
> "Think about the last phone or laptop you replaced. Do you know where it is right now? Neither
> do most organizations. Globally, less than a quarter of e-waste is formally recycled. The rest
> sits in drawers, ends up in landfills, or is taken apart without protection. And when a laptop
> *is* donated, it often still carries its previous owner's data."

**[0:40 – 1:30] What we built**
> "EcoRAEE Cloud gives every device an identity and a story. A generator registers a batch and
> requests a pickup or a drop-off. A collection point receives it. A certified technician
> classifies each device: reusable, repairable, recyclable or non-recoverable. The device then
> moves through refurbishment, recycling or disposal, and its traceability is only closed when
> there is a confirmed destination and evidence. Our rules live in the database itself, so
> nobody can skip a step, not even through a bug in the app."

**[1:30 – 2:40] The insight: math that finds the bottleneck**
> "We modeled the network as a directed graph with capacities and ran a max-flow algorithm on
> live data. Our collection points could send 200 kilograms a month, but the network only
> processes 105. Why? The minimum cut shows it: the bottleneck is the refurbishment workshop and
> its routes to schools. If we widen those routes, capacity grows 43 percent. If the workshop
> fails, it drops 57 percent, and not a single device reaches a school. That tells us exactly
> where the next investment should go."

**[2:40 – 3:40] Responsible by design**
> "Technology is not neutral, so we asked who wins and who loses. Informal recyclers could lose
> their income to a formal system. Schools receive devices nobody asked them about. And donated
> devices can leak personal data. These findings changed our design: pickup *or* drop-off for
> people without transport, a public dashboard with aggregates only, evidence restricted by
> role and purpose, and a new rule: no device reaches a beneficiary without a certified data
> wipe."

**[3:40 – 4:30] The pilot and how we will measure it**
> "We propose a six-month pilot: community collection points run by formalized recyclers, a
> student-run second workshop that relieves the bottleneck, and schools that state their needs
> and confirm the devices are used. We will measure it with indicators the system already
> computes: recovery rate, reuse rate, waste sent to disposal, network capacity, and, on the
> social side, devices actually in use, people included, and 100 percent certified wipes."

**[4:30 – 5:00] Close**
> "EcoRAEE Cloud turns e-waste from an invisible problem into a traceable, measurable and fair
> process. Every number we showed you can be verified in the system. Thank you, and we're happy
> to show you a device's full journey, live."

## 6.3 Speaker notes

- During the live demo, follow one device from registration to closure. Show the public site
  first (aggregates only) and then the system with one role.
- If asked about real data: "This is an academic scenario with synthetic data. The indicators
  and the code are ready for a real pilot."
