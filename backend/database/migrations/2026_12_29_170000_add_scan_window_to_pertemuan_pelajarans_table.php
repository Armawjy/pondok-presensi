<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pertemuan_pelajarans', function (Blueprint $table) {
            if (! Schema::hasColumn('pertemuan_pelajarans', 'batas_tepat_waktu_menit')) {
                $table->unsignedSmallInteger('batas_tepat_waktu_menit')->default(2)->after('jam_selesai_aktual');
            }
            if (! Schema::hasColumn('pertemuan_pelajarans', 'batas_alfa_menit')) {
                $table->unsignedSmallInteger('batas_alfa_menit')->default(5)->after('batas_tepat_waktu_menit');
            }
            if (! Schema::hasColumn('pertemuan_pelajarans', 'batas_alfa_at')) {
                $table->timestamp('batas_alfa_at')->nullable()->after('batas_alfa_menit');
            }
            if (! Schema::hasColumn('pertemuan_pelajarans', 'auto_alfa_applied_at')) {
                $table->timestamp('auto_alfa_applied_at')->nullable()->after('batas_alfa_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('pertemuan_pelajarans', function (Blueprint $table) {
            $columns = array_filter(
                ['batas_tepat_waktu_menit', 'batas_alfa_menit', 'batas_alfa_at', 'auto_alfa_applied_at'],
                fn (string $col) => Schema::hasColumn('pertemuan_pelajarans', $col),
            );
            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
