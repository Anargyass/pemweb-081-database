const form = document.querySelector("#form-nama");
const inputNama = document.querySelector("#nama");
const daftar = document.querySelector("#daftar-nama");
const pesan = document.querySelector("#pesan");
const tombol = form.querySelector("button");

// GET /hello: baca data nama mahasiswa, lalu tampilkan pada tabel.
async function muatNama() {
  const response = await fetch("/hello");
  if (!response.ok) throw new Error("Data gagal dimuat");
  const hasil = await response.json();
  daftar.replaceChildren();
  hasil.data.forEach((mahasiswa) => {
    const baris = daftar.insertRow();
    baris.insertCell().textContent = mahasiswa.id;
    baris.insertCell().textContent = mahasiswa.nama;
  });
}

// POST /hello: kirim nama dari form, kemudian ambil ulang daftar nama.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  tombol.disabled = true;
  try {
    const response = await fetch("/hello", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama: inputNama.value }),
    });
    const hasil = await response.json();
    pesan.textContent = hasil.message;
    if (response.ok) {
      form.reset();
      await muatNama();
    }
  } catch (error) {
    pesan.textContent = error.message;
  } finally {
    tombol.disabled = false;
  }
});

muatNama().catch((error) => { pesan.textContent = error.message; });
