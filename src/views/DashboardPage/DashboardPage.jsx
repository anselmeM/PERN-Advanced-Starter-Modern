import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useAuth } from "auth/AuthContext";
import { del, get, post } from "lib/api";

export default function DashboardPage() {
  const { user, subscription, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await get("/api/products"));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadProducts();
    if (searchParams.get("billing") === "success") refresh();
  }, [loadProducts, refresh, searchParams]);

  async function handleAddProduct(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await post("/api/products", { userId: user.id, name });
      setName("");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await del(`/api/products/${id}`);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpgrade() {
    setError("");
    setBusy(true);
    try {
      const data = await post("/api/billing/checkout", {});
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  if (!user) return null;
  const plan = subscription?.plan || "free";
  const status = subscription?.status || "free";

  return (
    <Container maxWidth="md" sx={{ pt: 14, pb: 8 }}>
      <Typography variant="h3" component="h1" gutterBottom>
        Dashboard
      </Typography>
      <Typography color="text.secondary" gutterBottom>
        {user.name} · {user.email} · {user.role}
      </Typography>

      {error ? <Alert severity="error" sx={{ my: 2 }}>{error}</Alert> : null}
      {searchParams.get("billing") === "success" ? (
        <Alert severity="success" sx={{ my: 2 }}>
          Payment received. Your plan updates here once Stripe confirms by webhook.
        </Alert>
      ) : null}
      {!user.emailVerifiedAt ? (
        <Alert severity="warning" sx={{ my: 2 }}>
          Email not verified yet. Open the link we sent to {user.email}
          (in development it is printed in the server log).
        </Alert>
      ) : null}

      <Paper elevation={2} sx={{ p: 3, mt: 3, scrollMarginTop: 96 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <Typography variant="h6">Plan: {plan}</Typography>
          <Chip label={status} size="small" />
          {subscription?.currentPeriodEnd ? (
            <Typography color="text.secondary">
              renews {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </Typography>
          ) : null}
        </Box>
        <Typography color="text.secondary" sx={{ my: 1 }}>
          Single-tenant billing: one subscription per account, upgraded by Stripe webhooks.
        </Typography>
        <Button variant="contained" onClick={handleUpgrade} disabled={busy || plan === "pro"} sx={{ scrollMarginTop: 96 }}>
          {plan === "pro" ? "Pro enabled" : "Upgrade to Pro"}
        </Button>
      </Paper>

      <Paper elevation={2} sx={{ p: 3, mt: 3, scrollMarginTop: 96 }}>
        <Typography variant="h6" gutterBottom>Your products</Typography>
        <Box component="form" onSubmit={handleAddProduct} sx={{ display: "flex", gap: 1, mb: 2 }}>
          <TextField
            label="Product name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            size="small"
            fullWidth
          />
          <Button type="submit" variant="contained" disabled={busy}>Add</Button>
        </Box>
        <Divider />
        {products.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            No products yet. Add your first one above.
          </Typography>
        ) : (
          <List>
            {products.map((product) => (
              <ListItem
                key={product.id}
                secondaryAction={(
                  <Button color="error" size="small" onClick={() => handleDelete(product.id)} sx={{ scrollMarginTop: 96 }}>
                    Delete
                  </Button>
                )}
              >
                <ListItemText primary={product.name} />
              </ListItem>
            ))}
          </List>
        )}
      </Paper>

      <Box sx={{ mt: 3 }}>
        <Button color="inherit" onClick={handleLogout} sx={{ scrollMarginTop: 96 }}>Log out</Button>
      </Box>
    </Container>
  );
}
