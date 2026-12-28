// Au demarrage de Jenkins : cree le travail "santea" s'il n'existe pas. Il lit le Jenkinsfile de la branche main.
import hudson.plugins.git.BranchSpec
import hudson.plugins.git.GitSCM
import hudson.triggers.SCMTrigger
import jenkins.model.Jenkins
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition
import org.jenkinsci.plugins.workflow.job.WorkflowJob

def jenkins = Jenkins.get()
jenkins.numExecutors = 1   // une seule chaine a la fois : la memoire du PC est limitee
// Connexion coupee pendant le telechargement du code : 5 nouveaux essais.
// Sans cela, un premier build rate ici arreterait la surveillance de main.
jenkins.scmCheckoutRetryCount = 5
if (jenkins.getItem('santea') == null) {
    def scm = new GitSCM(GitSCM.createRepoList(System.getenv('SANTEA_DEPOT'), null), [new BranchSpec('*/main')], null, null, [])
    def job = jenkins.createProject(WorkflowJob, 'santea')
    job.definition = new CpsScmFlowDefinition(scm, 'Jenkinsfile')
    job.addTrigger(new SCMTrigger('H/2 * * * *'))
    job.save()
}
jenkins.save()
