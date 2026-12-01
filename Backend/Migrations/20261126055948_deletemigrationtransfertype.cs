using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class deletemigrationtransfertype : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TransferType",
                schema: "dbo");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Add CreateTable here if you need rollback support.
        }
    }
}
