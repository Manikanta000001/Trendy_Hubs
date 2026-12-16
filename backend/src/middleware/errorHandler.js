export function notFound(req, res, _next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const status = Number(err.statusCode || err.status) || 500;
  const safeStatus = status >= 400 && status < 600 ? status : 500;

  if (process.env.NODE_ENV !== "production") {
    console.error(err);
  } else if (safeStatus >= 500) {
    console.error(err.message);
  }

  const payload = {
    success: false,
    message:
      safeStatus >= 500 && process.env.NODE_ENV === "production"
        ? "Internal server error. Please try again later."
        : err.message || "Something went wrong.",
  };

  if (process.env.NODE_ENV !== "production" && err.errors) {
    payload.errors = err.errors;
  }

  res.status(safeStatus).json(payload);
}
