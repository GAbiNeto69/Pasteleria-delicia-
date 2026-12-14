import app from "./app.js";
app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log("Delicia lista"),
);
