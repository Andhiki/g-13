import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    announcements: "src/announcements.ts",
    courses: "src/courses.ts",
    curricula: "src/curricula.ts",
    incidents: "src/incidents.ts",
    lecturers: "src/lecturers.ts",
    notifications: "src/notifications.ts",
    resources: "src/resources.ts",
    reviews: "src/reviews.ts",
    roles: "src/roles.ts",
    users: "src/users.ts",
  },
  format: "esm",
  dts: true,
  sourcemap: false,
});
