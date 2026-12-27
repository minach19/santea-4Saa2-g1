package tn.esprit.pharmacyservice.config;

import feign.FeignException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import tn.esprit.pharmacyservice.client.UserClient;
import tn.esprit.pharmacyservice.exception.ForbiddenException;

/**
 * Refuse un compte suspendu avant chaque demande : User Service repond 403 a GET /api/users/me.
 * Le catalogue reste public : sans jeton, ou si User Service est en panne, la demande continue. Les autres adresses
 * verifient elles-memes le role et le statut (StockService), et refusent en cas de doute.
 */
@Component
public class CompteActif implements HandlerInterceptor, WebMvcConfigurer {

    private final UserClient utilisateurs;

    public CompteActif(@Lazy UserClient utilisateurs) { this.utilisateurs = utilisateurs; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) { registry.addInterceptor(this).addPathPatterns("/api/**"); }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String jeton = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (jeton == null) return true;
        try {
            utilisateurs.getUser(jeton);
        } catch (FeignException.Forbidden e) {
            throw new ForbiddenException("Compte suspendu");
        } catch (FeignException e) {
            return true;
        }
        return true;
    }
}
