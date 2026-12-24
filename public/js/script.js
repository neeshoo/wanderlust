(() => {
  "use strict";

  // Bootstrap client-side form validation
  const forms = document.querySelectorAll(".needs-validation");
  Array.from(forms).forEach((form) => {
    form.addEventListener(
      "submit",
      (event) => {
        if (!form.checkValidity()) {
          event.preventDefault();
          event.stopPropagation();
        }
        form.classList.add("was-validated");
      },
      false
    );
  });

  // Live image preview for new/edit listing forms
  const fileInput = document.getElementById("listing-image-file");
  const urlInput = document.getElementById("listing-image-url");
  const previewWrap = document.getElementById("image-preview-wrap");
  const previewImg = document.getElementById("image-preview");

  if (fileInput && previewWrap && previewImg) {
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewWrap.classList.remove("d-none");
      };
      reader.readAsDataURL(file);
    });
  }

  if (urlInput && previewWrap && previewImg) {
    urlInput.addEventListener("input", () => {
      const value = urlInput.value.trim();
      if (value && /^https?:\/\//i.test(value)) {
        previewImg.src = value;
        previewWrap.classList.remove("d-none");
      }
    });
  }
})();
