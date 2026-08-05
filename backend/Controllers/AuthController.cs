using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using GestionApp.Api.Data;
using BCrypt.Net;

namespace GestionApp.Api.Controllers;

public class LoginRequest
{
    public string Nom { get; set; } = string.Empty;
    public string MotDePasse { get; set; } = string.Empty;
}

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _config;

    public AuthController(AppDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    // POST api/auth/login-boutique
    [HttpPost("login-boutique")]
    [AllowAnonymous]
    public async Task<IActionResult> LoginBoutique(LoginRequest request)
    {
        var boutique = await _context.Boutiques
            .FirstOrDefaultAsync(b => b.Nom == request.Nom && b.Actif);

        if (boutique == null)
            return Unauthorized("Boutique introuvable ou inactive.");

        bool motDePasseValide = BCrypt.Net.BCrypt.Verify(request.MotDePasse, boutique.MotDePasseHash);
        if (!motDePasseValide)
            return Unauthorized("Mot de passe incorrect.");

        var token = GenerateToken(boutique.Id.ToString(), boutique.Nom, "boutique");

        return Ok(new
        {
            token,
            boutiqueId = boutique.Id,
            nom = boutique.Nom
        });
    }

    private string GenerateToken(string id, string nom, string role)
    {
        var claims = new[]
        {
            new Claim("id", id),
            new Claim("nom", nom),
            new Claim(ClaimTypes.Role, role)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}