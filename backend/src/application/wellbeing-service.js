import { repo } from "../infrastructure/repository.js";
import * as s from "../domain/schemas.js";
import { z } from "zod";
export const wellbeing = {
  moods: (u) => repo.execute("wellbeing_1", [u.id]),
  addMood: (u, d) =>
    repo.create("moods", { user_id: u.id, ...s.mood.parse(d) }),
  activities: (u) => repo.execute("wellbeing_2", [u.id]),
  async complete(u, input) {
    const activity = z
      .enum([
        "Respirar conscientemente",
        "Caminar",
        "Tomar agua",
        "Pausa de descanso",
      ])
      .parse(input.activity);
    return repo.create("activity_completions", {
      user_id: u.id,
      activity,
      day: new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Lima",
      }).format(new Date()),
    });
  },
  questionnaires: (u) => repo.execute("wellbeing_3", [u.id]),
  answer: (u, input) =>
    repo.create("questionnaires", {
      user_id: u.id,
      answers: JSON.stringify(
        z.array(z.number().int().min(0).max(3)).length(8).parse(input.answers),
      ),
    }),
  notifications: (u) => repo.execute("wellbeing_4", [u.id]),
  async read(u, id) {
    s.uuid.parse(id);
    await repo.execute("wellbeing_5", [id, u.id]);
  },
};
