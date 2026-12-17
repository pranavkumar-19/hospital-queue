# Five-minute QueueLess demonstration

Start with a freshly seeded local database. Keep one browser tab on the private patient tracking link and a second on the staff portal.

- [ ] **Join.** Choose General Medicine, enter synthetic patient details and submit. The fresh seed has three patients ahead. Expect GEN-004, position 4 and 24 minutes at eight minutes per consultation.
- [ ] **Track.** Open the private link and enable sound. The three-turn banner appears. Search by GEN-004 or the submitted phone in another tab and verify the same counts.
- [ ] **Call.** Sign in as admin, select General Medicine, then call, start and complete each preceding patient's consultation. Confirm the patient's position and estimate decrease without reloading.
- [ ] **Alert.** Call next again. The patient's tracker displays Called and the call banner. With sound enabled and the device unmuted, listen for a tone.
- [ ] **Consultation.** Click Start consultation and Mark complete. Check the final status and today's served count in Analytics.
- [ ] **Cancellation.** Join again, choose Cancel token, keep the token once, then confirm leaving. The other tracker should update automatically.
- [ ] **Appointments.** Book an available future slot. Save its private link. At the reserved time, with the service running and the doctor available, check that the receipt switches to a live token. The automated test advances a booking fixture to verify this without waiting.
- [ ] **Staff controls.** Add a walk-in, reorder within its priority group, flag an emergency with a note, and skip a called no-show. A doctor login is limited to its assigned queue.
- [ ] **Display.** Switch to Tamil, tab through the controls, narrow the viewport and search by department. Use the same server address on both devices for a cross-device demonstration.

Run **npm test** to repeat the isolated server checks. The integration suite creates and removes its own database.
