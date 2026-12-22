import db from '$lib/server/db';
import { ensureSchema } from './ensure-helper';

const CORE = 'core';

export async function ensureCoreSchema() {
	await ensureSchema(CORE, [
		`CREATE TABLE IF NOT EXISTS pesan (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			pengirim_id INTEGER NOT NULL REFERENCES auth_user(id),
			penerima_id INTEGER REFERENCES auth_user(id),
			judul TEXT NOT NULL DEFAULT 'Pesan',
			isi TEXT NOT NULL,
			reply_to_id INTEGER REFERENCES pesan(id),
			dibaca INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS alamat (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			jalan TEXT NOT NULL,
			desa TEXT NOT NULL,
			kecamatan TEXT NOT NULL,
			kabupaten TEXT NOT NULL,
			provinsi TEXT,
			kode_pos TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS pegawai (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			nama TEXT NOT NULL,
			nip TEXT NOT NULL,
			sekolah_id INTEGER REFERENCES sekolah(id),
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS auth_user (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL,
			username_normalized TEXT NOT NULL,
			password_hash TEXT NOT NULL,
			password_salt TEXT NOT NULL,
			password_updated_at TEXT,
			must_change_password INTEGER NOT NULL DEFAULT 0,
			permissions TEXT NOT NULL DEFAULT '[]',
			type TEXT NOT NULL DEFAULT 'admin',
			sekolah_id INTEGER REFERENCES sekolah(id),
			pegawai_id INTEGER REFERENCES pegawai(id),
			kelas_id INTEGER REFERENCES kelas(id),
			mata_pelajaran_id INTEGER REFERENCES mata_pelajaran(id),
			nama_lengkap TEXT,
			tempat_lahir TEXT,
			tanggal_lahir TEXT,
			jenis_kelamin TEXT,
			ijazah TEXT,
			tahun_ijazah INTEGER,
			status_kepegawaian TEXT,
			golongan TEXT,
			jabatan TEXT,
			pangkat TEXT,
			tanggal_diangkat TEXT,
			tanggal_bekerja TEXT,
			tanggal_gaji_berkala TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(username_normalized)
		)`,
		`CREATE TABLE IF NOT EXISTS auth_session (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
			token_hash TEXT NOT NULL,
			user_agent TEXT,
			ip_address TEXT,
			expires_at TEXT NOT NULL,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(token_hash)
		)`,
		`CREATE INDEX IF NOT EXISTS auth_session_user_id_idx ON auth_session(user_id)`,
		`CREATE TABLE IF NOT EXISTS sekolah (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			jenjang_pendidikan TEXT NOT NULL,
			jenjang_variant TEXT,
			nama TEXT NOT NULL,
			npsn TEXT NOT NULL,
			alamat_id INTEGER NOT NULL REFERENCES alamat(id),
			logo BLOB,
			logo_type TEXT,
			logo_dinas BLOB,
			logo_dinas_type TEXT,
			website TEXT,
			email TEXT NOT NULL,
			kepala_sekolah_id INTEGER NOT NULL REFERENCES pegawai(id),
			lokasi_tanda_tangan TEXT,
			naungan TEXT NOT NULL DEFAULT 'kemendikbud',
			sumatif_bobot_lingkup INTEGER NOT NULL DEFAULT 60,
			sumatif_bobot_sts INTEGER NOT NULL DEFAULT 20,
			sumatif_bobot_sas INTEGER NOT NULL DEFAULT 20,
			sumatif_bobot_rts_lingkup INTEGER NOT NULL DEFAULT 70,
			sumatif_bobot_rts_sts INTEGER NOT NULL DEFAULT 30,
			rapor_kriteria_cukup INTEGER NOT NULL DEFAULT 85,
			rapor_kriteria_baik INTEGER NOT NULL DEFAULT 95,
			status_kepala_sekolah TEXT NOT NULL DEFAULT 'definitif',
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS feature_unlock (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sekolah_id INTEGER NOT NULL REFERENCES sekolah(id) ON DELETE CASCADE,
			feature_key TEXT NOT NULL,
			unlocked_at TEXT NOT NULL,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(sekolah_id, feature_key)
		)`,
		`CREATE TABLE IF NOT EXISTS tahun_ajaran (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sekolah_id INTEGER NOT NULL REFERENCES sekolah(id),
			nama TEXT NOT NULL,
			tanggal_mulai TEXT,
			tanggal_selesai TEXT,
			is_aktif INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(sekolah_id, nama)
		)`,
		`CREATE TABLE IF NOT EXISTS semester (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			tahun_ajaran_id INTEGER NOT NULL REFERENCES tahun_ajaran(id) ON DELETE CASCADE,
			tipe TEXT NOT NULL,
			nama TEXT NOT NULL,
			tanggal_mulai TEXT,
			tanggal_selesai TEXT,
			tanggal_bagi_raport TEXT,
			is_aktif INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(tahun_ajaran_id, tipe)
		)`,
		`CREATE TABLE IF NOT EXISTS kelas (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sekolah_id INTEGER NOT NULL REFERENCES sekolah(id) ON DELETE CASCADE,
			tahun_ajaran_id INTEGER NOT NULL REFERENCES tahun_ajaran(id) ON DELETE CASCADE,
			semester_id INTEGER NOT NULL REFERENCES semester(id) ON DELETE CASCADE,
			nama TEXT NOT NULL,
			fase TEXT,
			wali_kelas_id INTEGER REFERENCES pegawai(id) ON DELETE SET NULL,
			wali_asrama_id INTEGER REFERENCES pegawai(id) ON DELETE SET NULL,
			wali_asuh_id INTEGER REFERENCES pegawai(id) ON DELETE SET NULL,
			rapor_kriteria_cukup INTEGER,
			rapor_kriteria_baik INTEGER,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(sekolah_id, semester_id, nama)
		)`,
		`CREATE TABLE IF NOT EXISTS mata_pelajaran (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			kelas_id INTEGER NOT NULL REFERENCES kelas(id),
			nama TEXT NOT NULL,
			kode TEXT,
			kkm INTEGER NOT NULL DEFAULT 0,
			jenis TEXT NOT NULL,
			agama_key TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(kelas_id, nama)
		)`,
		`ALTER TABLE mata_pelajaran ADD COLUMN agama_key TEXT`,
		`ALTER TABLE sekolah ADD COLUMN penilaian_asrama INTEGER NOT NULL DEFAULT 1`,
		`CREATE TABLE IF NOT EXISTS auth_user_mata_pelajaran (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			auth_user_id INTEGER NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
			mata_pelajaran_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(auth_user_id, mata_pelajaran_id)
		)`,
		`CREATE INDEX IF NOT EXISTS auth_user_mata_pelajaran_user_idx ON auth_user_mata_pelajaran(auth_user_id)`,
		`CREATE INDEX IF NOT EXISTS auth_user_mata_pelajaran_mapel_idx ON auth_user_mata_pelajaran(mata_pelajaran_id)`,
		`CREATE TABLE IF NOT EXISTS auth_user_kelas (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			auth_user_id INTEGER NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
			kelas_id INTEGER NOT NULL REFERENCES kelas(id) ON DELETE CASCADE,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(auth_user_id, kelas_id)
		)`,
		`CREATE INDEX IF NOT EXISTS auth_user_kelas_user_idx ON auth_user_kelas(auth_user_id)`,
		`CREATE INDEX IF NOT EXISTS auth_user_kelas_kelas_idx ON auth_user_kelas(kelas_id)`,
		`CREATE TABLE IF NOT EXISTS tasks (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sekolah_id INTEGER NOT NULL REFERENCES sekolah(id) ON DELETE CASCADE,
			kelas_id INTEGER REFERENCES kelas(id) ON DELETE CASCADE,
			title TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'active',
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS wali_murid (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			nama TEXT NOT NULL,
			pekerjaan TEXT NOT NULL,
			kontak TEXT,
			alamat TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT
		)`,
		`CREATE TABLE IF NOT EXISTS murid (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			nis TEXT NOT NULL,
			nisn TEXT NOT NULL,
			sekolah_id INTEGER NOT NULL REFERENCES sekolah(id),
			semester_id INTEGER NOT NULL REFERENCES semester(id) ON DELETE CASCADE,
			kelas_id INTEGER NOT NULL REFERENCES kelas(id),
			nama TEXT NOT NULL,
			tempat_lahir TEXT NOT NULL,
			tanggal_lahir TEXT NOT NULL,
			jenis_kelamin TEXT NOT NULL,
			agama TEXT NOT NULL,
			pendidikan_sebelumnya TEXT NOT NULL,
			tanggal_masuk TEXT NOT NULL,
			alamat_id INTEGER NOT NULL REFERENCES alamat(id),
			ibu_id INTEGER REFERENCES wali_murid(id),
			ayah_id INTEGER REFERENCES wali_murid(id),
			wali_id INTEGER REFERENCES wali_murid(id),
			foto TEXT,
			wali_asuh_nama TEXT,
			wali_asuh_nip TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT,
			UNIQUE(sekolah_id, semester_id, nis)
		)`
	]);

	// Add tanggal_masuk column to existing semester tables (migration)
	try {
		await db.$client.execute(`ALTER TABLE semester ADD COLUMN tanggal_masuk TEXT`);
	} catch {
		// column already exists
	}

	// Per-class rapor criteria columns (migration for existing databases)
	const kelasRaporCriteriaColumns = [
		['rapor_kriteria_cukup', 'INTEGER'],
		['rapor_kriteria_baik', 'INTEGER']
	] as const;
	for (const [column, type] of kelasRaporCriteriaColumns) {
		try {
			await db.$client.execute(`ALTER TABLE kelas ADD COLUMN ${column} ${type}`);
		} catch {
			// column already exists
		}
	}

	// Pegawai scoping ke sekolah (migration untuk multi-sekolah / dapodik per sekolah)
	try {
		await db.$client.execute(
			`ALTER TABLE pegawai ADD COLUMN sekolah_id INTEGER REFERENCES sekolah(id)`
		);
	} catch {
		// column already exists
	}

	// Backfill sekolah_id utk pegawai hasil sync dapodik lama (sebelum kolom ini
	// ada). Data lama tidak punya jejak sekolah asal — pada kasus lazim (satu
	// sekolah dapodik diinstal dulu, sekolah lain ditambah manual) semua GTK
	// legacy diasosiasikan ke sekolah yang punya dapodik_settings. Skema lama
	// memang tak bisa memisahkan guru multi-sekolah; disambiguasi penuh butuh
	// resync. ponytail: perketat bila ada laporan sekolah-salah pada instalasi
	// multi-dapodik lama.
	try {
		await db.$client.execute(
			`UPDATE pegawai SET sekolah_id = (
				SELECT ds.sekolah_id FROM dapodik_settings ds
				WHERE ds.sekolah_id IS NOT NULL
				ORDER BY ds.id LIMIT 1
			)
			WHERE pegawai.sekolah_id IS NULL AND pegawai.dapodik_ptk_id IS NOT NULL
			  AND EXISTS (SELECT 1 FROM dapodik_settings ds WHERE ds.sekolah_id IS NOT NULL)`
		);
	} catch {
		// dapodik_settings belum ada — abaikan
	}

	// Profile columns on auth_user (migration for existing databases)
	const profileColumns = [
		['nama_lengkap', 'TEXT'],
		['tempat_lahir', 'TEXT'],
		['tanggal_lahir', 'TEXT'],
		['jenis_kelamin', 'TEXT'],
		['ijazah', 'TEXT'],
		['tahun_ijazah', 'INTEGER'],
		['status_kepegawaian', 'TEXT'],
		['golongan', 'TEXT'],
		['jabatan', 'TEXT'],
		['foto_profil', 'TEXT'],
		['foto_profil_type', 'TEXT'],
		['pangkat', 'TEXT'],
		['tanggal_pangkat', 'TEXT'],
		['tanggal_diangkat', 'TEXT'],
		['tanggal_bekerja', 'TEXT'],
		['tanggal_gaji_berkala', 'TEXT']
	] as const;
	for (const [column, type] of profileColumns) {
		try {
			await db.$client.execute(`ALTER TABLE auth_user ADD COLUMN ${column} ${type}`);
		} catch {
			// column already exists
		}
	}

	// pangkat column used to hold "tanggal pangkat terakhir" (a date). Now pangkat
	// holds the pangkat name (from /pengaturan/profil) and the date lives in
	// tanggal_pangkat. Move any existing date values over.
	try {
		await db.$client.execute(
			`UPDATE auth_user SET tanggal_pangkat = pangkat, pangkat = NULL
			 WHERE pangkat IS NOT NULL AND pangkat GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`
		);
	} catch {
		// column not yet available on old rows; ignore
	}

	// Backfill pangkat (nama pangkat) otomatis dari golongan. Data ini ditampilkan di SPPD.
	try {
		await db.$client.execute(
			`UPDATE auth_user
			 SET pangkat = CASE golongan
				WHEN 'II' THEN 'Pengatur Tingkat I'
				WHEN 'II/d' THEN 'Pengatur Tingkat I'
				WHEN 'III/a' THEN 'Penata Muda'
				WHEN 'III/b' THEN 'Penata Muda Tingkat I'
				WHEN 'III/c' THEN 'Penata'
				WHEN 'III/d' THEN 'Penata Tingkat I'
				WHEN 'IV/a' THEN 'Pembina'
				WHEN 'IV/b' THEN 'Pembina Tingkat I'
				WHEN 'IV/c' THEN 'Pembina Utama Muda'
				WHEN 'IV/d' THEN 'Pembina Utama Madya'
				WHEN 'IV/e' THEN 'Pembina Utama'
				ELSE pangkat
			 END
			 WHERE pangkat IS NULL OR pangkat = ''`
		);
	} catch {
		// column not yet available on old rows; ignore
	}

	// Create user_favorites table
	try {
		await db.$client.execute(`
				CREATE TABLE IF NOT EXISTS user_favorites (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					user_id INTEGER NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
					path TEXT NOT NULL,
					title TEXT NOT NULL,
					created_at TEXT NOT NULL,
					updated_at TEXT,
					UNIQUE(user_id, path)
				)
			`);
		await db.$client.execute(
			`CREATE INDEX IF NOT EXISTS user_favorites_user_idx ON user_favorites(user_id)`
		);
	} catch {
		// table already exists
	}

	// Create app_meta table (key-value store for app-level migration markers)
	try {
		await db.$client.execute(`
			CREATE TABLE IF NOT EXISTS app_meta (
				key TEXT PRIMARY KEY,
				value TEXT NOT NULL,
				created_at TEXT NOT NULL,
				updated_at TEXT
			)
		`);
	} catch {
		// table already exists
	}
}
