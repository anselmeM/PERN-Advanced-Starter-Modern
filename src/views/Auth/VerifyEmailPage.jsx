import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { post } from "lib/api";
import { useAuth } from "auth/AuthContext";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const { refresh } = useAuth();
  const [state, setState] = useState(token ? "working" : "missing");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        await post("/api/auth/verify-email", { token });
        if (!cancelled) {
          setState("done");
          refresh();
        }
      } catch {
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, refresh]);

  return (
    <Container maxWidth="sm" sx={{ pt: 14, pb: 8 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Verify email
        </Typography>
        {state === "working" ? <Alert severity="info">Verifying…</Alert> : null}
        {state === "done" ? (
          <Alert severity="success">
            Email verified. <Link to="/dashboard">Go to your dashboard</Link>
          </Alert>
        ) : null}
        {state === "failed" ? (
          <Alert severity="error">
            This link is invalid or expired. Log in and request a new one from the dashboard.
          </Alert>
        ) : null}
        {state === "missing" ? (
          <Alert severity="warning">
            This page needs a verification token. Open the link from your email.
          </Alert>
        ) : null}
      </Paper>
    </Container>
  );
}
