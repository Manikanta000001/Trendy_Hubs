
export const setRefreshCookie = (res, token) => {
  res.cookie("th_refresh", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
};

export const clearRefreshCookie = (res) => {
  res.clearCookie("th_refresh", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth"
  });
};
