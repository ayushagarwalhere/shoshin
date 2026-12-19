/* Upload rules read from official notices. Each entry links to its source; update `checked` whenever you re-read it.
   Sizes are in KB. `px` is [width, height]. `exact: false` means the notice gives no pixel size, so ours is only a sensible default. */
window.SHOSHIN_FORMS = (() => {
  const checked = '19 Dec 2026';
  const certificate = (id, label, required = false) => ({ id, label, kind: 'pdf', min: 50, max: 300, required });
  const neet = 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf';
  const jee = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf';
  return [
    { id: 'ssc', name: 'SSC CGL 2026', checked, source: 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf',
      manual: ['SSC takes your photo live in the form, so there is no photo file to upload.'],
      files: [
        { id: 'signature', label: 'Signature', kind: 'signature', px: [472, 157], exact: false, min: 10, max: 20, required: true, note: 'Para 9.6 asks for about 6 × 2 cm. Another page of the same notice says 4 × 2 cm. No pixel size is given.' } ] },
    { id: 'upsc', name: 'UPSC', checked, source: 'https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf',
      manual: ['Your face must fill about three quarters of the photo, on a plain white background.', 'Sign three times, one below the other, in black ink.', 'UPSC also takes a live photo in the form.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [413, 531], exact: false, min: 20, max: 200, required: true, note: 'UPSC says the photo must not be signed. No pixel size is given for it.' },
        { id: 'signature', label: 'Signature', kind: 'signature', px: [450, 500], exact: false, min: 20, max: 100, required: true, note: 'Three signatures in one image, 350–500 pixels.' } ] },
    { id: 'neet', name: 'NEET UG 2026', checked, source: neet,
      manual: ['About 80% of the photo should be your face, with ears visible, on a white background.', 'NEET also takes a live photo in the form.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [413, 531], exact: false, min: 10, max: 200, required: true, note: 'No pixel size is given.' },
        { id: 'signature', label: 'Signature', kind: 'signature', px: [472, 157], exact: false, min: 10, max: 100, required: true, note: 'No pixel size is given.' },
        { id: 'left-hand-impressions', label: 'Left hand fingers and thumb', kind: 'print', px: [900, 600], exact: false, min: 50, max: 200, required: true, note: 'The bulletin says 10–200 KB in one place and 50–300 KB in another. 50–200 KB satisfies both.' },
        { id: 'right-hand-impressions', label: 'Right hand fingers and thumb', kind: 'print', px: [900, 600], exact: false, min: 50, max: 200, required: true, note: 'The bulletin says 10–200 KB in one place and 50–300 KB in another. 50–200 KB satisfies both.' },
        certificate('class-10-certificate', 'Class 10 certificate', true), certificate('class-10-marksheet', 'Class 10 marksheet', true), certificate('address-proof', 'Address proof', true),
        certificate('category-certificate', 'Category certificate'), certificate('disability-certificate', 'Disability certificate') ] },
    { id: 'jee', name: 'JEE Main 2027', checked, source: jee,
      manual: ['About 80% of the photo should be your face, with ears visible, on a white background.', 'JEE Main also takes a live photo in the form.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [413, 531], exact: false, min: 10, max: 200, required: true, note: 'No pixel size is given.' },
        { id: 'signature', label: 'Signature', kind: 'signature', px: [472, 157], exact: false, min: 10, max: 100, required: true, note: 'No pixel size is given.' },
        certificate('class-10-certificate', 'Class 10 certificate or marksheet', true), certificate('disability-certificate', 'Disability certificate') ] },
    { id: 'ibps', name: 'IBPS PO 2026', checked, source: 'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf',
      manual: ['Write the declaration yourself, in English, not in capital letters.', 'Do not sign in capital letters.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [200, 230], exact: true, min: 20, max: 50, required: true },
        { id: 'signature', label: 'Signature', kind: 'signature', px: [140, 60], exact: true, min: 10, max: 20, required: true },
        { id: 'thumb-impression', label: 'Left thumbprint', kind: 'print', px: [240, 240], exact: true, min: 20, max: 50, required: true },
        { id: 'declaration', label: 'Handwritten declaration', kind: 'signature', px: [800, 400], exact: true, min: 50, max: 100, required: true },
        { id: 'class-10-certificate', label: 'Class 10 certificate', kind: 'pdf', min: 0, max: 500, required: true, note: 'A4 page size.' } ] },
    { id: 'pan', name: 'PAN (Protean)', checked, source: 'https://tin.tin.proteantech.in/pan/InstructionDSC.html',
      manual: ['These limits are for the Protean site. UTIITSL has different ones.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [197, 276], exact: true, min: 0, max: 20, required: true, note: '3.5 × 2.5 cm at 200 DPI.' },
        { id: 'signature', label: 'Signature', kind: 'signature', px: [354, 157], exact: true, min: 0, max: 10, required: true, note: '2 × 4.5 cm at 200 DPI.' },
        { id: 'supporting-documents', label: 'Supporting documents', kind: 'pdf', min: 0, max: 300, perPage: true, required: true, note: '300 KB for each page. Protean asks for PDF/A or JPEG, and this makes a normal PDF.' } ] },
    { id: 'passport', name: 'Indian passport', checked, source: 'https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf',
      manual: ['Your face must fill 80–85% of the photo, on a white background.', 'The photo must not be altered by software, so only crop and resize it.', 'Applications from abroad also need a signature file. Check your mission\u2019s page for its size.'],
      files: [
        { id: 'photo', label: 'Photo', kind: 'photo', px: [630, 810], exact: true, min: 10, max: 250, required: true, note: 'The pixel size is from Passport Seva. The 10–250 KB limit is from Indian consulates, for applications abroad.' } ] }
  ];
})();
