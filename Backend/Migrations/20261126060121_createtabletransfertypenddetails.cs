using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class createtabletransfertypenddetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TransferDetails",
                columns: table => new
                {
                    ID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    DistrictId = table.Column<int>(type: "int", nullable: true),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    MandiId = table.Column<int>(type: "int", nullable: true),
                    PlotTypeId = table.Column<int>(type: "int", nullable: true),
                    PlotNo = table.Column<int>(type: "int", nullable: true),
                    PlotSize = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AllotteeName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AllotteeFatherName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AllotteeMobileNo = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AllotteeEmail = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AllotteeStateId = table.Column<int>(type: "int", nullable: true),
                    AllotteeDistrictId = table.Column<int>(type: "int", nullable: true),
                    AllotteeCityId = table.Column<int>(type: "int", nullable: true),
                    AllotteeAddress = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AadharNumber = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PanNumber = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PanDocument = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    LastPaymentReceipt = table.Column<bool>(type: "bit", nullable: true),
                    NoDueCertificate = table.Column<bool>(type: "bit", nullable: true),
                    BForm = table.Column<bool>(type: "bit", nullable: true),
                    ConveyanceDeed = table.Column<bool>(type: "bit", nullable: true),
                    SaleDeed = table.Column<bool>(type: "bit", nullable: true),
                    PermissionToSellCertificate = table.Column<bool>(type: "bit", nullable: true),
                    PartnershipDeed = table.Column<bool>(type: "bit", nullable: true),
                    NOCFromConcernedBank = table.Column<bool>(type: "bit", nullable: true),
                    DeathCertificate = table.Column<bool>(type: "bit", nullable: true),
                    LegalHeirCertificate = table.Column<bool>(type: "bit", nullable: true),
                    TransferTypeID = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransferDetails", x => x.ID);
                });

            migrationBuilder.CreateTable(
                name: "TransferType",
                columns: table => new
                {
                    ID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TransferTypeName = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransferType", x => x.ID);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TransferDetails");

            migrationBuilder.DropTable(
                name: "TransferType");
        }
    }
}
