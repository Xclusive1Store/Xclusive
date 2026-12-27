const client = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

async function loadPayment() {
  const message = document.getElementById("message");

  const { data, error } = await client
    .from("payment_settings")
    .select("upi_id,payee_name,qr_image_url")
    .eq("id", true)
    .single();

  if (error || !data || !data.upi_id) {
    message.textContent = "UPI payment is currently unavailable.";
    return;
  }

  document.getElementById("upi").textContent = data.upi_id;
  document.getElementById("payee").textContent = data.payee_name || "";

  if (data.qr_image_url) {
    document.getElementById("qr").src = data.qr_image_url;
  } else {
    document.getElementById("qr").hidden = true;
  }

  document.getElementById("details").hidden = false;
  message.textContent = "Scan the QR or open your UPI app.";

  document.getElementById("pay").onclick = () => {
    const url = "upi://pay?pa=" + encodeURIComponent(data.upi_id) +
      "&pn=" + encodeURIComponent(data.payee_name || "Xclusive Store") +
      "&cu=INR";

    window.location.href = url;
  };
}

loadPayment();