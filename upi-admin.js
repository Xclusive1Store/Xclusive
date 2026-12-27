const client = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const statusBox = document.getElementById("status");
const settingsBox = document.getElementById("settings");
const preview = document.getElementById("preview");

let currentSettings = null;

async function start() {
  const { data: { user }, error } = await client.auth.getUser();

  if (error || !user) {
    statusBox.textContent = "Please login with your admin account first.";
    return;
  }

  const { data: admin, error: adminError } = await client
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) {
    statusBox.textContent = "Access denied: Admin only.";
    return;
  }

  const { data, error: readError } = await client
    .from("payment_settings")
    .select("*")
    .eq("id", true)
    .single();

  if (readError) {
    statusBox.textContent = "Settings error: " + readError.message;
    return;
  }

  currentSettings = data;
  document.getElementById("upi").value = data.upi_id || "";
  document.getElementById("payee").value = data.payee_name || "";

  if (data.qr_image_url) {
    preview.src = data.qr_image_url;
    preview.hidden = false;
  }

  statusBox.textContent = "Admin verified.";
  settingsBox.hidden = false;
}

document.getElementById("qr").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("Only JPG, PNG or WEBP images allowed.");
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Image must be below 5 MB.");
    event.target.value = "";
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

document.getElementById("save").addEventListener("click", async () => {
  const upi = document.getElementById("upi").value.trim();
  const payee = document.getElementById("payee").value.trim();
  const file = document.getElementById("qr").files[0];

  if (!upi || !payee) {
    alert("Enter UPI ID and payee name.");
    return;
  }

  if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(upi)) {
    alert("Enter a valid UPI ID.");
    return;
  }

  const { data: { user } } = await client.auth.getUser();
  if (!user) {
    alert("Login expired. Login again.");
    return;
  }

  let qrUrl = currentSettings?.qr_image_url || null;

  if (file) {
    const filename = `${user.id}/${Date.now()}.${file.name.split(".").pop().toLowerCase()}`;

    const { error: uploadError } = await client.storage
      .from("payment-qr")
      .upload(filename, file, {
        upsert: false,
        contentType: file.type
      });

    if (uploadError) {
      alert("QR upload failed: " + uploadError.message);
      return;
    }

    const { data } = client.storage
      .from("payment-qr")
      .getPublicUrl(filename);

    qrUrl = data.publicUrl;
  }

  const { error } = await client
    .from("payment_settings")
    .update({
      upi_id: upi,
      payee_name: payee,
      qr_image_url: qrUrl,
      updated_at: new Date().toISOString()
    })
    .eq("id", true);

  if (error) {
    alert("Save failed: " + error.message);
    return;
  }

  currentSettings.qr_image_url = qrUrl;
  alert("UPI settings saved successfully!");
});

start();