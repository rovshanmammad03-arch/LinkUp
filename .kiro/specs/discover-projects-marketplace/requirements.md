# Requirements Document

## Introduction

Bu sened Lumify tetbiqinin "Kesf et" (Discover) sehifesindeki layiheler bolmesinin marketplace (bazar) konsepsine uygun yeniden qurulmasina dair teleblerI ehatə edir. Məqsəd — istifadəçilərin GitHub-da yaratdıqları hazır layihələri platforma əlavə etməsi, digər istifadəçilərin isə bu layihələrə baxa və GitHub vasitəsilə istifadə edə bilməsidir. Bu yanaşma Google Play Store / App Store kimi bir kəşf təcrübəsini hədəfləyir.

Mövcud funksionallıq (layihə elanı yerləşdirib iştirakçı axtarmaq) ayrı tab kimi qorunacaq. Yeni "Marketplace" tab-ı mövcud "Layihələr" tab-ından ayrı əlavə ediləcəkdir.

## Glossary

- **Marketplace**: İstifadəçilərin öz GitHub layihələrini nümayiş etdirdiyi və başqalarının bu layihələri kəşf edə bildiyi layihə kataloqu.
- **Showcase_Project**: Marketplace-ə əlavə edilmiş GitHub layihəsi; GitHub linki, şəkillər, ad, açıqlama kimi metadata-ya malikdir.
- **Project_Owner**: Marketplace-ə Showcase_Project əlavə edən istifadəçi.
- **Visitor**: Marketplace-i nəzərdən keçirən, başqa istifadəçilərə aid Showcase_Project-lərə baxan istifadəçi.
- **GitHub_URL**: `https://github.com/` ilə başlayan və mövcud bir GitHub repository-yə işarə edən URL.
- **Showcase_Image**: Layihəni vizual nümayiş etdirmək üçün yüklənmiş ekran görüntüsü və ya tanıtım şəkli.
- **View_Count**: Hər hansı bir Visitor-un Showcase_Project-in detallarını açması ilə artırılan sayğac.
- **Star**: Visitor-un bir Showcase_Project-ə bəyəndiyini bildirmək üçün verdiyi reaksiya.
- **Validator**: GitHub URL formatını yoxlayan servis komponenti.
- **Marketplace_Service**: Showcase_Project-lərin saxlanması, oxunması, yenilənməsi və silinməsini idarə edən servis.
- **Showcase_Card**: Marketplace siyahısında hər Showcase_Project-i nümayiş etdirən UI komponenti.
- **Details_Modal**: Seçilmiş Showcase_Project-in tam məlumatını göstərən açılan pəncərə.
- **Discover_Page**: Lumify tətbiqinin kəşf səhifəsi — mövcud `src/pages/Discover.jsx` faylı.

---

## Requirements

### Requirement 1: Marketplace Tab-inin Elave Edilmesi

**User Story:** As a user, I want to see a new "Marketplace" tab on the Discover page, so that I can explore published GitHub projects in a dedicated section.

#### Acceptance Criteria

1. THE Discover_Page SHALL display a "Marketplace" tab alongside the existing "People" and "Projects" tabs.
2. WHEN a user clicks the "Marketplace" tab, THE Discover_Page SHALL activate the Marketplace view.
3. WHILE the "Marketplace" tab is active, THE Discover_Page SHALL display only Showcase_Projects.
4. WHILE the "Projects" tab is active, THE Discover_Page SHALL continue to display existing project listings for finding collaborators.
5. WHILE the "Marketplace" tab is active, THE Discover_Page SHALL display an "Add Project to Marketplace" button.

---

### Requirement 2: Marketplace-e Layihe Elave Etme

**User Story:** As a Project_Owner, I want to add my GitHub project to the Marketplace, so that other users can discover and use it.

#### Acceptance Criteria

1. WHEN a Project_Owner clicks "Add Project to Marketplace", THE Discover_Page SHALL open the project submission form.
2. THE project submission form SHALL include the following fields: project name (required), GitHub URL (required), short description (required), detailed description (optional), category (optional), technology tags (optional), Showcase_Images (minimum 1, maximum 5).
3. WHEN a Project_Owner submits the form, THE Validator SHALL verify that the provided GitHub_URL starts with the prefix `https://github.com/`.
4. IF the provided GitHub_URL does not have a valid format, THEN THE Validator SHALL display a descriptive error message to the user.
5. IF the project name field is empty, THEN THE project submission form SHALL prevent form submission.
6. IF the short description field is empty, THEN THE project submission form SHALL prevent form submission.
7. IF no Showcase_Image has been selected, THEN THE project submission form SHALL prevent form submission.
8. WHEN a Project_Owner submits a valid form, THE Marketplace_Service SHALL store the new Showcase_Project in the `showcase_projects` table.
9. WHEN a Showcase_Project is successfully created, THE Discover_Page SHALL display a success notification to the Project_Owner.

---

### Requirement 3: Showcase Sekillerin Idarə Edilmesi

**User Story:** As a Project_Owner, I want to upload screenshots and promotional images for my project, so that Visitors can visually evaluate it.

#### Acceptance Criteria

1. THE project submission form SHALL accept image uploads in PNG, JPG, JPEG, and WEBP formats.
2. IF an uploaded image exceeds 5 MB, THEN THE project submission form SHALL reject that image and display an error message informing the user of the file size limit.
3. THE project submission form SHALL allow a maximum of 5 Showcase_Images to be uploaded at one time.
4. IF 5 Showcase_Images have already been added, THEN THE project submission form SHALL prevent additional image uploads.
5. WHEN a Project_Owner removes an uploaded image, THE project submission form SHALL remove that image from the list.
6. THE project submission form SHALL display a preview thumbnail for each uploaded image.

---

### Requirement 4: Marketplace Kataloqu Gorunusu

**User Story:** As a Visitor, I want to browse all projects added to the Marketplace as cards, so that I can easily find interesting projects.

#### Acceptance Criteria

1. WHEN the "Marketplace" tab is active, THE Discover_Page SHALL display all active Showcase_Projects as Showcase_Cards in a grid layout.
2. THE Showcase_Card SHALL include the following information: primary Showcase_Image, project name, short description, Project_Owner name and profile picture, Star count, View_Count, technology tags, and a GitHub link button.
3. THE Discover_Page SHALL display Showcase_Projects in descending order by creation date in the Marketplace view.
4. WHILE Marketplace Showcase_Projects are loading, THE Discover_Page SHALL display a loading indicator.
5. IF there are no Showcase_Projects in the Marketplace, THEN THE Discover_Page SHALL display an empty state message.

---

### Requirement 5: Layihe Axtarisi ve Filtrasiyasi

**User Story:** As a Visitor, I want to search and filter projects in the Marketplace, so that I can quickly find projects related to specific technologies or topics.

#### Acceptance Criteria

1. THE Discover_Page SHALL display a search input when the "Marketplace" tab is active.
2. WHEN a Visitor enters text in the search input, THE Discover_Page SHALL filter Showcase_Projects by project name, short description, and technology tags.
3. THE Discover_Page SHALL provide a category filter selection option.
4. WHEN a Visitor selects a category filter, THE Discover_Page SHALL display only Showcase_Projects belonging to the selected category.
5. THE Discover_Page SHALL provide a sort selection option with the following choices: newest, most starred, most viewed.
6. WHEN a Visitor changes the sort selection, THE Discover_Page SHALL re-sort and display Showcase_Projects according to the selected criterion.
7. IF a search query returns no results, THEN THE Discover_Page SHALL display an appropriate empty state message to the user.

---

### Requirement 6: Layihe Detallari Gorunusu

**User Story:** As a Visitor, I want to click on a Showcase_Project and see its full details, so that I can better evaluate the project's functionality, technologies, and author.

#### Acceptance Criteria

1. WHEN a Visitor clicks on a Showcase_Card, THE Discover_Page SHALL open the Details_Modal.
2. THE Details_Modal SHALL include the following information: a sliding gallery for all Showcase_Images, project name, full description, technology tags, category, Project_Owner name/profile picture/profile link, creation date, Star count, View_Count, and a GitHub link button.
3. WHEN the Details_Modal opens, THE Marketplace_Service SHALL increment the View_Count of that Showcase_Project by 1.
4. THE Details_Modal SHALL provide left-to-right sliding functionality in the image gallery.
5. WHEN a Visitor clicks the "View on GitHub" button, THE Details_Modal SHALL open the GitHub_URL in a new browser tab.
6. WHEN a Visitor wants to close the Details_Modal, THE Details_Modal SHALL close when the close button is clicked or when clicking outside the modal.

---

### Requirement 7: Ulduz (Beyenme) Funksionalligi

**User Story:** As a Visitor, I want to star projects I like and remove my star, so that I can bookmark valuable projects.

#### Acceptance Criteria

1. THE Showcase_Card SHALL display a star button for each Showcase_Project.
2. WHEN a Visitor clicks the star button, THE Marketplace_Service SHALL record that Visitor's star action.
3. WHEN a Visitor clicks the star button on a project they have already starred, THE Marketplace_Service SHALL remove that star.
4. THE Showcase_Card SHALL display the current Star count in real time.
5. IF a Visitor is not authenticated, THEN THE Showcase_Card SHALL redirect the user to log in when the star button is clicked.
6. THE Showcase_Card SHALL visually distinguish a Showcase_Project that the current user has starred.

---

### Requirement 8: Oz Layihesini Idare Etme

**User Story:** As a Project_Owner, I want to edit or delete a project I added to the Marketplace, so that I can keep the information up to date.

#### Acceptance Criteria

1. WHILE a Project_Owner views a Showcase_Card belonging to themselves, THE Showcase_Card SHALL display an options menu with "Edit" and "Delete" choices.
2. WHEN a Project_Owner clicks "Edit", THE Discover_Page SHALL open an edit form pre-populated with existing data.
3. WHEN a Project_Owner saves changes, THE Marketplace_Service SHALL update the Showcase_Project data.
4. WHEN a Project_Owner clicks "Delete", THE Discover_Page SHALL display a confirmation modal to confirm the delete operation.
5. WHEN a Project_Owner confirms deletion, THE Marketplace_Service SHALL delete the Showcase_Project from the `showcase_projects` table.
6. WHEN a Showcase_Project is deleted, THE Discover_Page SHALL immediately remove that project from the Marketplace catalog.

---

### Requirement 9: Verilenlər Bazasi Strukturu

**User Story:** As a developer, I want Marketplace data to be correctly structured in Supabase, so that queries are executed efficiently.

#### Acceptance Criteria

1. THE Marketplace_Service SHALL store Showcase_Projects in a `showcase_projects` table containing the following fields: `id`, `author_id`, `title`, `short_description`, `full_description`, `github_url`, `images` (array of URLs), `tags` (array of strings), `category`, `stars_count`, `views_count`, `created_at`, `updated_at`.
2. THE Marketplace_Service SHALL store star data in a `showcase_stars` table: `id`, `project_id`, `user_id`, `created_at`.
3. THE Marketplace_Service SHALL enforce a unique constraint on the `(project_id, user_id)` pair in the `showcase_stars` table.
4. THE Marketplace_Service SHALL maintain a foreign key relationship with the `profiles` table via the `author_id` column.
5. WHEN a Showcase_Project is deleted, THE Marketplace_Service SHALL delete all associated `showcase_stars` records via cascade deletion.

---

### Requirement 10: Movcud Funksionalliqin Qorunmasi

**User Story:** As a user, I want the existing "Projects" tab functionality for posting project listings and finding collaborators to remain unchanged.

#### Acceptance Criteria

1. THE Discover_Page SHALL preserve the existing "Projects" tab with all its functionality: project listings, collaborator applications, role slots, and application management.
2. THE Discover_Page SHALL continue using the existing `projectsService` for the "Projects" tab.
3. WHEN a user adds a project to the Marketplace, THE Marketplace_Service SHALL use a separate `showcase_projects` table for this operation.
4. THE Discover_Page SHALL preserve the existing "People" tab with all its functionality: user search, follow, and messaging.
